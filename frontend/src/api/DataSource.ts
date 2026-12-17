import type { Annotation, Asset, CreateAnnotationInput, UpdateAnnotationInput } from './types';

/**
 * Everything the UI needs from storage. Implemented over HTTP for the real app and over
 * browser storage for the static demo; both reject with {@link ApiError}.
 */
export interface DataSource {
  listAssets(): Promise<Asset[]>;
  listAnnotations(assetId: string): Promise<Annotation[]>;
  createAnnotation(assetId: string, input: CreateAnnotationInput): Promise<Annotation>;
  updateAnnotation(id: string, input: UpdateAnnotationInput): Promise<Annotation>;
  deleteAnnotation(id: string): Promise<void>;
}
