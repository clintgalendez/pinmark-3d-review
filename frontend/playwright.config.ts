import { defineConfig, devices } from '@playwright/test';

// Runs against the Docker Compose stack (`make up`), the same image CI builds.
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${process.env.APP_PORT ?? '8080'}`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Software WebGL (SwiftShader), so the 3D view renders on CI runners without a GPU.
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
