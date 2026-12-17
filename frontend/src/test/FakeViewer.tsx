import type { Viewer } from '../scene/Viewer';

type ViewerProps = Parameters<typeof Viewer>[0];

/** Stands in for the WebGL viewer in jsdom: exposes pins and placement as plain buttons. */
export function FakeViewer({ pins, draft, onPlace, onSelect }: ViewerProps) {
  return (
    <div data-testid="fake-viewer">
      <button
        type="button"
        onClick={() => {
          onPlace({
            position: { x: 0.1, y: 0.2, z: 0.3 },
            normal: { x: 0, y: 1, z: 0 },
            partName: 'Base frame',
          });
        }}
      >
        Simulate placing a pin
      </button>
      {pins.map((p) => (
        <button
          key={p.annotation.id}
          type="button"
          onClick={() => {
            onSelect(p.annotation.id);
          }}
        >
          Pin {p.number}
        </button>
      ))}
      {draft && <p>Draft pin on {draft.partName}</p>}
    </div>
  );
}
