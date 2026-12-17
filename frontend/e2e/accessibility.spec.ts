import { expect, pumpSkid, test } from './fixtures';

// axe-core finds a subset of WCAG failures automatically; keyboard and screen-reader behaviour is
// covered by the other specs and by component tests.
test.describe('accessibility scan (axe-core): no serious or critical violations', () => {
  test('main view', async ({ openAsset, seriousA11yViolations }) => {
    await openAsset(pumpSkid);
    expect(await seriousA11yViolations()).toEqual([]);
  });

  test('new annotation form, including a field error', async ({
    page,
    openAsset,
    seriousA11yViolations,
  }) => {
    await openAsset(pumpSkid);
    await page.getByRole('button', { name: 'Place pin at view centre', exact: true }).click();
    await page.getByRole('button', { name: 'Save annotation', exact: true }).click();
    expect(await seriousA11yViolations()).toEqual([]);
  });

  test('selected annotation with the delete confirmation open', async ({
    page,
    openAsset,
    createAnnotation,
    uniqueTitle,
    seriousA11yViolations,
  }) => {
    const created = await createAnnotation(pumpSkid, uniqueTitle('Scan target'));
    await openAsset(pumpSkid, created.id);
    await page.getByRole('button', { name: 'Delete…', exact: true }).click();
    expect(await seriousA11yViolations()).toEqual([]);
  });
});
