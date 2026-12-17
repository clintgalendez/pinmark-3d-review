import { CameraControls, useGLTF, useProgress } from '@react-three/drei';
import { Canvas, type ThreeEvent, useThree } from '@react-three/fiber';
import {
  type KeyboardEvent,
  type RefObject,
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Box3, Raycaster, Sphere, Vector2 } from 'three';
import type { Asset } from '../api/types';
import {
  focusPose,
  hasWebGL,
  type Placement,
  placementFromHit,
  resolveModelUrl,
  viewCommandForKey,
} from './geometry';
import { DraftPin, Pin } from './Pins';
import type { NumberedAnnotation } from './types';
import { ViewerErrorBoundary } from './ViewerErrorBoundary';

interface ViewerProps {
  asset: Asset;
  pins: NumberedAnnotation[];
  selectedId: string | null;
  draft: Placement | null;
  onPlace: (placement: Placement) => void;
  onSelect: (id: string) => void;
  /** Called when "Place pin at view centre" finds no surface. */
  onPlaceMissed: () => void;
}

/** Pointer travel, in pixels, above which a click is treated as the end of a drag. */
const DRAG_THRESHOLD = 4;

export function Viewer({ onPlaceMissed, ...sceneProps }: ViewerProps) {
  const [webgl] = useState(hasWebGL);
  const controlsRef = useRef<CameraControls>(null);
  const centreHitRef = useRef<(() => Placement | null) | null>(null);
  const helpId = useId();
  const { asset, onPlace } = sceneProps;
  const loading = useProgress((state) => state.active);
  // Busy until the model is loaded and framed; assistive tech and the E2E tests both wait on it.
  const [ready, setReady] = useState(false);

  function handleKeyDown(event: KeyboardEvent) {
    const controls = controlsRef.current;
    const command = viewCommandForKey(event.key);
    if (!controls || !command || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (command.kind === 'rotate') void controls.rotate(command.azimuth, command.polar, true);
    if (command.kind === 'zoom')
      void controls.dolly(controls.distance * 0.2 * command.direction, true);
    if (command.kind === 'reset') void controls.reset(true);
  }

  function placeAtCentre() {
    const placement = centreHitRef.current?.() ?? null;
    if (placement) onPlace(placement);
    else onPlaceMissed();
  }

  if (!webgl) {
    return (
      <ViewerFallback reason="This browser cannot display 3D graphics (WebGL is unavailable)." />
    );
  }

  return (
    <div className="relative h-full min-h-80">
      <ViewerErrorBoundary
        key={asset.id}
        fallback={(error) => <ViewerFallback reason={error.message} />}
      >
        {/* role="application" is correct here: the region handles its own arrow keys, which the
            linter cannot know. Pins and toolbar buttons remain ordinary focusable buttons. */}
        <div
          role="application"
          aria-roledescription="3D viewer"
          aria-label={`${asset.name}, 3D view`}
          aria-describedby={helpId}
          aria-busy={!ready}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          className="absolute inset-0 cursor-crosshair focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-amber-400"
        >
          <Canvas camera={{ fov: 45, near: 0.01, far: 100, position: [2, 1.5, 2.5] }} dpr={[1, 2]}>
            <color attach="background" args={['#0f172a']} />
            <hemisphereLight args={['#ffffff', '#334155', 1.5]} />
            <directionalLight position={[3, 5, 4]} intensity={2.5} />
            <CameraControls ref={controlsRef} makeDefault smoothTime={0.35} />
            <Suspense fallback={null}>
              <Scene
                {...sceneProps}
                controlsRef={controlsRef}
                centreHitRef={centreHitRef}
                onReady={setReady}
              />
            </Suspense>
          </Canvas>
        </div>
      </ViewerErrorBoundary>
      {loading && (
        <p
          role="status"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center text-sm text-slate-300"
        >
          Loading model…
        </p>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-wrap items-end justify-between gap-2 p-3">
        <p
          id={helpId}
          className="max-w-md rounded bg-slate-950/80 px-2 py-1 text-xs text-slate-300"
        >
          Click the model to place a pin. Drag to orbit, scroll to zoom. With the view focused:
          arrow keys orbit, + and − zoom, 0 resets.
        </p>
        <div className="pointer-events-auto flex gap-2">
          <button
            type="button"
            onClick={() => void controlsRef.current?.reset(true)}
            className="rounded border border-slate-600 bg-slate-900/90 px-3 py-1.5 text-sm hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            Reset view
          </button>
          <button
            type="button"
            onClick={placeAtCentre}
            className="rounded bg-amber-400 px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Place pin at view centre
          </button>
        </div>
      </div>
    </div>
  );
}

interface SceneProps extends Omit<ViewerProps, 'onPlaceMissed'> {
  controlsRef: RefObject<CameraControls | null>;
  centreHitRef: RefObject<(() => Placement | null) | null>;
  /** Must be stable: it is an effect dependency. */
  onReady: (ready: true) => void;
}

function Scene({
  asset,
  pins,
  selectedId,
  draft,
  onPlace,
  onSelect,
  controlsRef,
  centreHitRef,
  onReady,
}: SceneProps) {
  const { scene } = useGLTF(resolveModelUrl(asset.modelUrl));
  const camera = useThree((state) => state.camera);
  const radius = useMemo(
    () => new Box3().setFromObject(scene).getBoundingSphere(new Sphere()).radius,
    [scene],
  );

  // Frame the model on load and remember that view for "Reset view".
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    // fitToSphere keeps the initial three-quarter angle; fitToBox would snap to a face.
    void controls.fitToSphere(scene, false).then(() => {
      controls.saveState();
      onReady(true);
    });
  }, [scene, controlsRef, onReady]);

  // Fly to the selected pin. Depends on primitives so a refetch of the same pin does not re-fly.
  const selected = pins.find((p) => p.annotation.id === selectedId)?.annotation;
  const [px, py, pz] = selected
    ? [selected.position.x, selected.position.y, selected.position.z]
    : [];
  const [nx, ny, nz] = selected ? [selected.normal.x, selected.normal.y, selected.normal.z] : [];
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || px === undefined || py === undefined || pz === undefined) return;
    const { eye, target } = focusPose(
      { x: px, y: py, z: pz },
      { x: nx ?? 0, y: ny ?? 1, z: nz ?? 0 },
      Math.max(radius * 0.9, 0.25),
    );
    void controls.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, true);
  }, [selectedId, px, py, pz, nx, ny, nz, radius, controlsRef]);

  // Lets the toolbar place a pin where the centre of the view meets the model.
  useEffect(() => {
    const raycaster = new Raycaster();
    centreHitRef.current = () => {
      raycaster.setFromCamera(new Vector2(0, 0), camera);
      const [hit] = raycaster.intersectObject(scene, true);
      return hit ? placementFromHit(hit) : null;
    };
    return () => {
      centreHitRef.current = null;
    };
  }, [camera, scene, centreHitRef]);

  function handleClick(event: ThreeEvent<MouseEvent>) {
    if (event.delta > DRAG_THRESHOLD) return; // The pointer moved: this was an orbit drag.
    event.stopPropagation(); // Only the nearest surface counts.
    const placement = placementFromHit(event);
    if (placement) onPlace(placement);
  }

  return (
    <>
      <primitive object={scene} onClick={handleClick} />
      {pins.map((pin) => (
        <Pin
          key={pin.annotation.id}
          pin={pin}
          selected={pin.annotation.id === selectedId}
          onSelect={onSelect}
        />
      ))}
      {draft && <DraftPin position={draft.position} />}
    </>
  );
}

function ViewerFallback({ reason }: { reason: string }) {
  return (
    <div role="alert" className="flex h-full min-h-80 items-center justify-center p-6 text-center">
      <div className="max-w-sm space-y-2">
        <p className="font-medium">The 3D view could not be shown.</p>
        <p className="text-sm text-slate-400">{reason}</p>
        <p className="text-sm text-slate-400">You can still review annotations in the list.</p>
      </div>
    </div>
  );
}
