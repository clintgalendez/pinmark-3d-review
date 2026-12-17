import type { Ref } from 'react';
import { STATUSES } from '../api/types';
import type { NumberedAnnotation } from '../scene/types';
import { pinClasses } from '../ui/severity';

export type StatusFilter = 'All' | (typeof STATUSES)[number];
const FILTERS: StatusFilter[] = ['All', ...STATUSES];

interface AnnotationListProps {
  headingRef: Ref<HTMLHeadingElement>;
  items: NumberedAnnotation[];
  total: number;
  filter: StatusFilter;
  onFilterChange: (filter: StatusFilter) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function AnnotationList({
  headingRef,
  items,
  total,
  filter,
  onFilterChange,
  selectedId,
  onSelect,
}: AnnotationListProps) {
  return (
    <section aria-labelledby="annotations-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="annotations-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-base font-semibold focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          Annotations{' '}
          <span className="font-normal text-slate-400">
            ({items.length} of {total})
          </span>
        </h2>
        <fieldset className="flex rounded border border-slate-700 text-sm">
          <legend className="sr-only">Show</legend>
          {FILTERS.map((option) => (
            <label
              key={option}
              className="cursor-pointer px-2.5 py-1 first:rounded-l last:rounded-r has-checked:bg-slate-700 has-focus-visible:outline-2 has-focus-visible:outline-amber-400"
            >
              <input
                type="radio"
                name="status-filter"
                value={option}
                checked={filter === option}
                onChange={() => {
                  onFilterChange(option);
                }}
                className="sr-only"
              />
              {option}
            </label>
          ))}
        </fieldset>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-slate-400">
          {total === 0
            ? 'No annotations yet. Click the model to place the first pin.'
            : `No ${filter.toLowerCase()} annotations.`}
        </p>
      ) : (
        <ol className="space-y-1.5">
          {items.map(({ annotation, number }) => (
            <li key={annotation.id}>
              <button
                type="button"
                aria-current={annotation.id === selectedId ? 'true' : undefined}
                onClick={() => {
                  onSelect(annotation.id);
                }}
                className="flex w-full items-start gap-3 rounded border border-transparent p-2 text-left hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400 aria-[current=true]:border-amber-400/70 aria-[current=true]:bg-slate-800"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${pinClasses(annotation)}`}
                >
                  {number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    <span className="sr-only">{number}.</span> {annotation.title}
                  </span>
                  <span className="block text-xs text-slate-400">
                    {annotation.severity} · {annotation.status}
                    {annotation.partName && ` · ${annotation.partName}`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
