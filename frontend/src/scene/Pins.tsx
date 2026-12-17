import { Html } from '@react-three/drei';
import type { PointerEvent } from 'react';
import type { Vector3 } from '../api/types';
import { pinClasses } from '../ui/severity';
import type { NumberedAnnotation } from './types';

// Pins live in their own React root inside the canvas wrapper; stopping the pointer events
// here keeps a click on a pin from also placing a new pin on the model behind it.
const stop = (event: PointerEvent) => {
  event.stopPropagation();
};

export function Pin({
  pin,
  selected,
  onSelect,
}: {
  pin: NumberedAnnotation;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const { annotation, number } = pin;
  const { x, y, z } = annotation.position;
  return (
    <Html position={[x, y, z]} center zIndexRange={[20, 10]}>
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`Pin ${number}: ${annotation.title}${annotation.status === 'Resolved' ? ' (resolved)' : ''}`}
        onPointerDown={stop}
        onPointerUp={stop}
        onClick={() => {
          onSelect(annotation.id);
        }}
        className={`flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold shadow-lg transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${pinClasses(annotation)} ${selected ? 'scale-125 border-white' : 'border-slate-950/60'}`}
      >
        {number}
      </button>
    </Html>
  );
}

export function DraftPin({ position }: { position: Vector3 }) {
  return (
    <Html position={[position.x, position.y, position.z]} center zIndexRange={[30, 21]}>
      <span
        aria-hidden="true"
        className="block size-7 animate-pulse rounded-full border-2 border-dashed border-white bg-amber-400/80 shadow-lg"
      />
    </Html>
  );
}
