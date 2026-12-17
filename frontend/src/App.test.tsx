import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App shell', () => {
  it('renders the landmarks and a skip link to the main content', () => {
    render(<App />);

    expect(screen.getByRole('banner')).toHaveTextContent('Pinmark');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('region', { name: '3D viewer' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Annotations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
  });
});
