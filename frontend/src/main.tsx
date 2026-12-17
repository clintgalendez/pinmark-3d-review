import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DataSourceContext } from './api/dataSourceContext';
import { createHttpDataSource } from './api/httpDataSource';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const queryClient = new QueryClient();
const dataSource = createHttpDataSource();

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <DataSourceContext value={dataSource}>
        <App />
      </DataSourceContext>
    </QueryClientProvider>
  </StrictMode>,
);
