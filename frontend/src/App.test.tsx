import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ApiError } from './api/ApiError';
import type { DataSource } from './api/DataSource';
import { makeAnnotation } from './test/fixtures';
import { createWrapper } from './test/providers';

const dataSource: DataSource = {
  listAssets: vi.fn(() =>
    Promise.resolve([
      {
        id: 'pump-skid',
        name: 'Pump skid PS-200',
        description: 'Synthetic sample.',
        modelUrl: 'models/pump-skid.glb',
      },
    ]),
  ),
  listAnnotations: vi.fn(() => Promise.resolve([makeAnnotation()])),
  createAnnotation: vi.fn(),
  updateAnnotation: vi.fn(),
  deleteAnnotation: vi.fn(),
};

describe('App shell', () => {
  it('renders the landmarks and a skip link to the main content', async () => {
    render(<App />, { wrapper: createWrapper(dataSource) });

    expect(screen.getByRole('banner')).toHaveTextContent('Pinmark');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(await screen.findByRole('region', { name: '3D viewer' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Annotations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
  });

  it('shows why the models could not be loaded and lets the user retry', async () => {
    const listAssets = vi
      .fn<DataSource['listAssets']>()
      .mockRejectedValueOnce(new ApiError(0))
      .mockResolvedValue([]);
    const failing: DataSource = { ...dataSource, listAssets };
    render(<App />, { wrapper: createWrapper(failing) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(listAssets).toHaveBeenCalledTimes(2);
  });

  it('explains when the browser cannot show 3D instead of failing', async () => {
    render(<App />, { wrapper: createWrapper(dataSource) });

    expect(await screen.findByRole('alert')).toHaveTextContent('The 3D view could not be shown.');
    expect(screen.getByRole('alert')).toHaveTextContent('WebGL is unavailable');
  });
});
