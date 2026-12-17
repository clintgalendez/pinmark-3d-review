import type { Annotation } from '../api/types';

/** An annotation with its display number, which matches between the list and the scene. */
export interface NumberedAnnotation {
  annotation: Annotation;
  number: number;
}
