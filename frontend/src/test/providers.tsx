import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { DataSource } from '../api/DataSource';
import { DataSourceContext } from '../api/dataSourceContext';

/** Wraps children in the app's providers with a fresh, non-retrying query client. */
export function createWrapper(dataSource: DataSource) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <DataSourceContext value={dataSource}>{children}</DataSourceContext>
      </QueryClientProvider>
    );
  };
}
