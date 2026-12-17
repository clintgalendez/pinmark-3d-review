import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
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
  it('renders the landmarks and a skip link to the main content', () => {
    render(<App />, { wrapper: createWrapper(dataSource) });

    expect(screen.getByRole('banner')).toHaveTextContent('Pinmark');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('region', { name: '3D viewer' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Annotations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
  });

  it('explains when the browser cannot show 3D instead of failing', async () => {
    render(<App />, { wrapper: createWrapper(dataSource) });

    expect(await screen.findByRole('alert')).toHaveTextContent('The 3D view could not be shown.');
    expect(screen.getByRole('alert')).toHaveTextContent('WebGL is unavailable');
  });
});
