import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ApiError } from './api/ApiError';
import { makeAnnotation } from './test/fixtures';
import { memoryDataSource } from './test/memoryDataSource';
import { createWrapper } from './test/providers';

vi.mock('./scene/Viewer', async () => ({ Viewer: (await import('./test/FakeViewer')).FakeViewer }));

const guard = makeAnnotation({ title: 'Guard too close to hub', severity: 'High' });
const lugs = makeAnnotation({ title: 'Add lifting lugs', status: 'Resolved' });
const strap = makeAnnotation({ title: 'Battery strap missing', assetId: 'quadcopter-frame' });

/** Renders the app and waits until the first asset's annotation list has loaded. */
async function renderApp(dataSource = memoryDataSource([guard, lugs, strap])) {
  const user = userEvent.setup();
  render(<App />, { wrapper: createWrapper(dataSource) });
  await screen.findByRole('heading', { name: /^Annotations/ });
  return { user, dataSource };
}

const panel = () => screen.getByRole('complementary', { name: 'Annotations' });
const list = () => within(panel()).getByRole('list');
const status = () => within(panel()).getByRole('status');

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('annotation panel', () => {
  it('lists the first asset’s annotations and filters them by status with stable numbers', async () => {
    const { user } = await renderApp();

    expect(await within(panel()).findByText('Guard too close to hub')).toBeInTheDocument();
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2);

    await user.click(screen.getByRole('radio', { name: 'Resolved' }));

    const items = within(list()).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('2. Add lifting lugs');
    expect(screen.getByRole('heading', { name: /Annotations/ })).toHaveTextContent('(1 of 2)');
  });

  it('selects an annotation, shows its details and focuses the heading', async () => {
    const { user } = await renderApp();

    await user.click(await screen.findByRole('button', { name: /Guard too close to hub/ }));

    const heading = screen.getByRole('heading', { name: 'Annotation 1: Guard too close to hub' });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('button', { name: /Guard too close to hub/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(window.location.search).toBe(`?asset=pump-skid&annotation=${guard.id}`);
  });

  it('creates an annotation from a placed pin and selects it', async () => {
    const { user, dataSource } = await renderApp();
    await screen.findByText('Guard too close to hub');

    await user.click(screen.getByRole('button', { name: 'Simulate placing a pin' }));
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveFocus();
    expect(status()).toHaveTextContent('Pin placed on Base frame.');

    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Weld spatter on rail');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Severity' }), 'Low');
    await user.click(screen.getByRole('button', { name: 'Save annotation' }));

    expect(
      await screen.findByRole('heading', { name: 'Annotation 3: Weld spatter on rail' }),
    ).toHaveFocus();
    expect(dataSource.createAnnotation).toHaveBeenCalledWith('pump-skid', {
      title: 'Weld spatter on rail',
      body: null,
      partName: 'Base frame',
      severity: 'Low',
      position: { x: 0.1, y: 0.2, z: 0.3 },
      normal: { x: 0, y: 1, z: 0 },
    });
    expect(status()).toHaveTextContent('Annotation “Weld spatter on rail” saved.');
  });

  it('requires a title before saving a new annotation', async () => {
    const { user, dataSource } = await renderApp();
    await screen.findByText('Guard too close to hub');
    await user.click(screen.getByRole('button', { name: 'Simulate placing a pin' }));

    await user.type(screen.getByRole('textbox', { name: 'Title' }), '   ');
    await user.click(screen.getByRole('button', { name: 'Save annotation' }));

    const title = screen.getByRole('textbox', { name: 'Title' });
    expect(title).toHaveAttribute('aria-invalid', 'true');
    expect(title).toHaveAccessibleDescription('Enter a title.');
    expect(title).toHaveFocus();
    expect(dataSource.createAnnotation).not.toHaveBeenCalled();
  });

  it('shows server validation errors next to the field they belong to', async () => {
    const dataSource = memoryDataSource([guard]);
    dataSource.createAnnotation.mockRejectedValue(
      new ApiError(400, {
        title: 'One or more validation errors occurred.',
        errors: { Body: ['Too long.'] },
      }),
    );
    const { user } = await renderApp(dataSource);
    await screen.findByText('Guard too close to hub');
    await user.click(screen.getByRole('button', { name: 'Simulate placing a pin' }));

    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Valid title');
    await user.click(screen.getByRole('button', { name: 'Save annotation' }));

    expect(await screen.findByRole('textbox', { name: /Details/ })).toHaveAccessibleDescription(
      'Too long.',
    );
  });

  it('cannot be cancelled while a save is in flight', async () => {
    const dataSource = memoryDataSource([guard]);
    let finishSave: () => void = () => undefined;
    const create = dataSource.createAnnotation.getMockImplementation();
    if (!create) throw new Error('expected a default implementation');
    dataSource.createAnnotation.mockImplementationOnce(
      (...args) =>
        new Promise((resolve) => {
          finishSave = () => {
            resolve(create(...args));
          };
        }),
    );
    const { user } = await renderApp(dataSource);

    await user.click(screen.getByRole('button', { name: 'Simulate placing a pin' }));
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Slow save');
    await user.click(screen.getByRole('button', { name: 'Save annotation' }));

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeInTheDocument();

    finishSave();
    expect(
      await screen.findByRole('heading', { name: 'Annotation 2: Slow save' }),
    ).toBeInTheDocument();
  });

  it('cancels a new annotation with Escape', async () => {
    const { user } = await renderApp();
    await screen.findByText('Guard too close to hub');
    await user.click(screen.getByRole('button', { name: 'Simulate placing a pin' }));

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('form', { name: 'New annotation' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Draft pin/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Annotations/ })).toHaveFocus();
  });

  it('resolves and reopens the selected annotation', async () => {
    const { user } = await renderApp();
    await user.click(await screen.findByRole('button', { name: /Guard too close to hub/ }));

    await user.click(screen.getByRole('button', { name: 'Resolve' }));
    expect(await screen.findByRole('button', { name: 'Reopen' })).toBeInTheDocument();
    expect(status()).toHaveTextContent('Annotation resolved.');

    await user.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(await screen.findByRole('button', { name: 'Resolve' })).toBeInTheDocument();
  });

  it('keeps the user’s edits when someone else saved first, and can overwrite on request', async () => {
    const dataSource = memoryDataSource([guard]);
    const { user } = await renderApp(dataSource);
    await user.click(await screen.findByRole('button', { name: /Guard too close to hub/ }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const title = screen.getByRole('textbox', { name: 'Title' });
    await user.clear(title);
    await user.type(title, 'My wording');

    dataSource.editBehindTheScenes(guard.id, { title: 'Their wording' });
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Someone else changed this annotation while you were editing.');
    await waitFor(() => {
      expect(alert).toHaveTextContent('“Their wording”');
    });
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('My wording');

    await user.click(screen.getByRole('button', { name: 'Save my version anyway' }));

    expect(
      await screen.findByRole('heading', { name: 'Annotation 1: My wording' }),
    ).toBeInTheDocument();
    expect(dataSource.updateAnnotation).toHaveBeenLastCalledWith(
      guard.id,
      expect.objectContaining({ title: 'My wording', version: guard.version + 1 }),
    );
  });

  it('asks for confirmation before deleting and returns focus to the list', async () => {
    const { user, dataSource } = await renderApp();
    await user.click(await screen.findByRole('button', { name: /Guard too close to hub/ }));

    await user.click(screen.getByRole('button', { name: 'Delete…' }));
    expect(screen.getByText('Delete annotation 1? This cannot be undone.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(dataSource.deleteAnnotation).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete…' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Delete…' }));
    await user.click(screen.getByRole('button', { name: 'Delete annotation' }));

    await waitFor(() => {
      expect(within(list()).queryByText('Guard too close to hub')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /Annotations/ })).toHaveFocus();
    expect(status()).toHaveTextContent('Annotation “Guard too close to hub” deleted.');
    expect(window.location.search).toBe('?asset=pump-skid');
  });

  it('blocks choosing another annotation while a form is open', async () => {
    const { user } = await renderApp();
    await user.click(await screen.findByRole('button', { name: /Guard too close to hub/ }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));

    await user.click(screen.getByRole('button', { name: 'Pin 2' }));

    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Guard too close to hub');
    expect(status()).toHaveTextContent(
      'Save or cancel the open form before choosing another annotation.',
    );
  });
});

describe('deep links', () => {
  it('opens the linked asset and annotation', async () => {
    window.history.replaceState(null, '', `/?asset=quadcopter-frame&annotation=${strap.id}`);
    await renderApp();

    expect(
      await screen.findByRole('heading', { name: 'Annotation 1: Battery strap missing' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Model' })).toHaveValue('quadcopter-frame');
  });

  it('explains when the linked annotation no longer exists', async () => {
    window.history.replaceState(
      null,
      '',
      '/?asset=pump-skid&annotation=00000000-0000-7000-8000-ffffffffffff',
    );
    await renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The linked annotation was not found.',
    );
  });

  it('switching models clears the selection and updates the link', async () => {
    window.history.replaceState(null, '', `/?asset=pump-skid&annotation=${guard.id}`);
    const { user } = await renderApp();
    await screen.findByRole('heading', { name: /Guard too close to hub/ });

    await user.selectOptions(screen.getByRole('combobox', { name: 'Model' }), 'quadcopter-frame');

    expect(await within(panel()).findByText('Battery strap missing')).toBeInTheDocument();
    expect(window.location.search).toBe('?asset=quadcopter-frame');
  });
});
