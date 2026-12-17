import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has no WebGL; return null quietly instead of logging "not implemented" for every canvas.
HTMLCanvasElement.prototype.getContext = () => null;

afterEach(() => {
  cleanup();
});
