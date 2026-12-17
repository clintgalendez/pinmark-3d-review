import type { Annotation, Severity } from '../api/types';

/** Pin and badge colours. Resolved annotations are muted whatever their severity. */
const SEVERITY_CLASSES: Record<Severity, string> = {
  Critical: 'bg-red-600 text-white',
  High: 'bg-orange-500 text-slate-950',
  Medium: 'bg-amber-300 text-slate-950',
  Low: 'bg-sky-300 text-slate-950',
};

export function pinClasses(annotation: Pick<Annotation, 'severity' | 'status'>) {
  return annotation.status === 'Resolved'
    ? 'bg-slate-500 text-white'
    : SEVERITY_CLASSES[annotation.severity];
}
