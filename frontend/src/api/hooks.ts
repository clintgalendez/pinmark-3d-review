import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDataSource } from './dataSourceContext';
import type { CreateAnnotationInput, UpdateAnnotationInput } from './types';

export const queryKeys = {
  assets: ['assets'] as const,
  annotations: (assetId: string) => ['annotations', assetId] as const,
};

export function useAssets() {
  const dataSource = useDataSource();
  return useQuery({
    queryKey: queryKeys.assets,
    queryFn: () => dataSource.listAssets(),
    staleTime: Infinity, // The catalogue only changes with a deployment.
  });
}

export function useAnnotations(assetId: string | undefined) {
  const dataSource = useDataSource();
  return useQuery({
    queryKey: queryKeys.annotations(assetId ?? ''),
    queryFn: assetId ? () => dataSource.listAnnotations(assetId) : skipToken,
  });
}

/**
 * Mutations for one asset's annotations. Each refreshes that asset's list when it settles, and
 * stays pending until the refresh lands, so callers never see a stale list after success. A
 * failed update (for example a 409 conflict) refreshes too, so the list shows what was saved.
 */
export function useAnnotationMutations(assetId: string) {
  const dataSource = useDataSource();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.annotations(assetId) });

  const create = useMutation({
    mutationFn: (input: CreateAnnotationInput) => dataSource.createAnnotation(assetId, input),
    onSettled: refresh,
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateAnnotationInput }) =>
      dataSource.updateAnnotation(id, input),
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: string) => dataSource.deleteAnnotation(id),
    onSettled: refresh,
  });

  return { create, update, remove };
}
