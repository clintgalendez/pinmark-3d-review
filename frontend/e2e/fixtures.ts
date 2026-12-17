import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

export { expect };

export const pumpSkid = { id: 'pump-skid', name: 'Pump skid PS-200' } as const;
export const quadcopter = { id: 'quadcopter-frame', name: 'Quadcopter frame QF-4' } as const;
type Asset = typeof pumpSkid | typeof quadcopter;

interface CreatedAnnotation {
  id: string;
  title: string;
}

interface Fixtures {
  /** A title no other test or run uses. Annotations whose title starts with it are deleted after the test. */
  uniqueTitle: (label: string) => string;
  /** Creates an annotation through the API, so a test can start from known data. */
  createAnnotation: (asset: Asset, title: string) => Promise<CreatedAnnotation>;
  /** Opens an asset (optionally with an annotation selected) and waits until the model is framed. */
  openAsset: (asset: Asset, annotationId?: string) => Promise<void>;
  /** Runs axe on the current page and returns only serious and critical violations. */
  seriousA11yViolations: () => Promise<{ id: string; impact?: string | null; help: string }[]>;
}

interface AnnotationDto {
  id: string;
  title: string;
}

export const test = base.extend<Fixtures>({
  uniqueTitle: async ({ request }, provide) => {
    const titles: string[] = [];
    await provide((label) => {
      const title = `${label} ${crypto.randomUUID().slice(0, 8)}`;
      titles.push(title);
      return title;
    });
    for (const asset of [pumpSkid, quadcopter]) {
      const response = await request.get(`/api/assets/${asset.id}/annotations`);
      const annotations = (await response.json()) as AnnotationDto[];
      for (const annotation of annotations.filter((a) => titles.some((t) => a.title.startsWith(t))))
        await request.delete(`/api/annotations/${annotation.id}`);
    }
  },

  createAnnotation: async ({ request }, provide) => {
    await provide(async (asset, title) => {
      const response = await request.post(`/api/assets/${asset.id}/annotations`, {
        data: {
          title,
          body: 'Created by an end-to-end test.',
          partName: 'Test part',
          severity: 'Medium',
          position: { x: 0, y: 0.5, z: 0 },
          normal: { x: 0, y: 1, z: 0 },
        },
      });
      expect(response.status()).toBe(201);
      return (await response.json()) as CreatedAnnotation;
    });
  },

  openAsset: async ({ page }, provide) => {
    await provide(async (asset, annotationId) => {
      const query = new URLSearchParams({ asset: asset.id });
      if (annotationId) query.set('annotation', annotationId);
      await page.goto(`/?${query.toString()}`);
      await expect(viewer(page, asset)).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    });
  },

  seriousA11yViolations: async ({ page }, provide) => {
    await provide(async () => {
      const results = await new AxeBuilder({ page }).analyze();
      return results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map(({ id, impact, help }) => ({ id, impact, help }));
    });
  },
});

export function viewer(page: Page, asset: Asset): Locator {
  return page.getByRole('application', { name: `${asset.name}, 3D view` });
}

export function panel(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Annotations' });
}

export function listItem(page: Page, title: string): Locator {
  return panel(page).getByRole('listitem').filter({ hasText: title });
}

export function detailHeading(page: Page, title: string): Locator {
  return panel(page).getByRole('heading', {
    name: new RegExp(`^Annotation \\d+: ${escape(title)}$`),
  });
}

/** Presses Tab until the target has focus, so tests reach controls the way a keyboard user does. */
export async function tabTo(page: Page, target: Locator, maxPresses = 40): Promise<void> {
  for (let i = 0; i < maxPresses; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
