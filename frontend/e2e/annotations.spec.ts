import type { Page } from '@playwright/test';
import {
  detailHeading,
  expect,
  listItem,
  panel,
  pumpSkid,
  quadcopter,
  tabTo,
  test,
  viewer,
} from './fixtures';

test('a reviewer pins a note on the model, then edits, resolves, filters and deletes it', async ({
  page,
  openAsset,
  uniqueTitle,
}) => {
  const title = uniqueTitle('Check motor cooling clearance');
  await openAsset(pumpSkid);

  // Click the motor housing, away from the seed pins (default framing at 1280×720).
  const view = viewer(page, pumpSkid);
  const box = await view.boundingBox();
  if (!box) throw new Error('viewer not laid out');
  await view.click({ position: { x: box.width * 0.417, y: box.height * 0.456 } });
  await expect(panel(page).getByRole('status')).toContainText('Pin placed on Motor housing');

  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('textbox', { name: /Details/ }).fill('Fan cowl is 40 mm from the wall.');
  await page.getByRole('combobox', { name: 'Severity' }).selectOption('High');
  await page.getByRole('button', { name: 'Save annotation', exact: true }).click();
  await expect(detailHeading(page, title)).toBeVisible();
  await expect(
    page.getByRole('button', { name: new RegExp(`^Pin \\d+: ${title}$`) }),
  ).toBeVisible();

  // It persisted, and the URL now links to it.
  await page.reload();
  await expect(detailHeading(page, title)).toBeVisible();
  await expect(panel(page).getByText('Fan cowl is 40 mm from the wall.')).toBeVisible();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(`${title} (edited)`);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(detailHeading(page, `${title} (edited)`)).toBeVisible();

  await page.getByRole('button', { name: 'Resolve', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reopen', exact: true })).toBeVisible();

  await showOnly(page, 'Open');
  await expect(listItem(page, title)).toHaveCount(0);
  await showOnly(page, 'Resolved');
  await expect(listItem(page, title)).toHaveCount(1);
  await showOnly(page, 'All');

  await page.getByRole('button', { name: 'Delete…', exact: true }).click();
  await page.getByRole('button', { name: 'Delete annotation', exact: true }).click();
  await expect(listItem(page, title)).toHaveCount(0);
  await expect(panel(page).getByRole('status')).toContainText('deleted');
});

test('a keyboard-only reviewer places a pin, creates a note, finds it in the list and resolves it', async ({
  page,
  openAsset,
  uniqueTitle,
}) => {
  const title = uniqueTitle('Keyboard check');
  await openAsset(quadcopter);

  await tabTo(page, page.getByRole('button', { name: 'Place pin at view centre', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();
  await page.keyboard.type(title);
  await page.keyboard.press('Enter');
  await expect(detailHeading(page, title)).toBeVisible();

  // Leave the note, then come back to it from the list.
  await page.keyboard.press('Escape');
  const item = listItem(page, title).getByRole('button');
  await tabTo(page, item);
  await page.keyboard.press('Enter');
  await expect(item).toHaveAttribute('aria-current', 'true');
  await expect(detailHeading(page, title)).toBeVisible();

  await tabTo(page, page.getByRole('button', { name: 'Resolve', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Reopen', exact: true })).toBeVisible();
});

test('a shared link opens the asset with the linked annotation selected', async ({
  page,
  openAsset,
  createAnnotation,
  uniqueTitle,
}) => {
  const created = await createAnnotation(quadcopter, uniqueTitle('Linked note'));

  await openAsset(quadcopter, created.id);

  await expect(page.getByRole('combobox', { name: 'Model' })).toHaveValue(quadcopter.id);
  await expect(detailHeading(page, created.title)).toBeVisible();
  await expect(listItem(page, created.title).getByRole('button')).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect(
    page.getByRole('button', { name: new RegExp(`^Pin \\d+: ${created.title}$`) }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('saving without a title shows a field error and keeps the draft', async ({
  page,
  openAsset,
}) => {
  await openAsset(pumpSkid);
  await page.getByRole('button', { name: 'Place pin at view centre', exact: true }).click();

  await page.getByRole('button', { name: 'Save annotation', exact: true }).click();

  const titleField = page.getByRole('textbox', { name: 'Title' });
  await expect(titleField).toBeFocused();
  await expect(titleField).toHaveAttribute('aria-invalid', 'true');
  await expect(titleField).toHaveAccessibleDescription(/Enter a title\./);
  await expect(page.getByRole('button', { name: 'Save annotation', exact: true })).toBeVisible();
});

test.describe('on a phone-sized screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the annotation panel stacks under the viewer without sideways scrolling', async ({
    page,
    openAsset,
  }) => {
    await openAsset(pumpSkid);

    const viewerBox = await viewer(page, pumpSkid).boundingBox();
    const panelBox = await panel(page).boundingBox();
    if (!viewerBox || !panelBox) throw new Error('layout boxes missing');
    expect(panelBox.y).toBeGreaterThanOrEqual(viewerBox.y + viewerBox.height);
    expect(panelBox.width).toBeGreaterThan(350);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });
});

/** Clicks a filter's visible label (the radio inside is visually hidden), as a mouse user would. */
async function showOnly(page: Page, filter: 'All' | 'Open' | 'Resolved') {
  const group = panel(page).getByRole('group', { name: 'Show' });
  await group.getByText(filter, { exact: true }).click();
  await expect(group.getByRole('radio', { name: filter })).toBeChecked();
}
