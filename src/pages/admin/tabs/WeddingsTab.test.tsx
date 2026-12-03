import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WeddingsTab } from './WeddingsTab';

const mocks = vi.hoisted(() => ({
  fetchAdminWeddings: vi.fn(),
  fetchWeddingSettings: vi.fn(),
  createAdminWedding: vi.fn(),
  updateWeddingSettings: vi.fn(),
  fetchConfirmations: vi.fn(),
}));

vi.mock('../../../services/wedding/api/admin-wedding.api', () => ({
  fetchAdminWeddings: mocks.fetchAdminWeddings,
  fetchWeddingSettings: mocks.fetchWeddingSettings,
  createAdminWedding: mocks.createAdminWedding,
  updateWeddingSettings: mocks.updateWeddingSettings,
}));

vi.mock('../../../services/wedding/api/confirmations.api', () => ({
  fetchConfirmations: mocks.fetchConfirmations,
}));

// The rich-HTML editors are irrelevant here; this test pins the photo list wiring.
vi.mock('../components/WeddingContentFields', () => ({ WeddingContentFields: () => null }));
vi.mock('./WeddingQrCard', () => ({ WeddingQrCard: () => null }));
vi.mock('./WeddingQrArchiveButton', () => ({ WeddingQrArchiveButton: () => null }));
vi.mock('../managers/WeddingManagersDrawer', () => ({ WeddingManagersDrawer: () => null }));
vi.mock('../invitations/WeddingInvitationsDrawer', () => ({ WeddingInvitationsDrawer: () => null }));
// PageHeader reads the admin shell outlet context; this test only needs the tab content.
vi.mock('@ui/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

const WEDDING = {
  id: 1,
  slug: 'anna-joan',
  title: 'Anna & Joan',
  eventDate: '2026-09-15',
  closingDate: null,
  createdAt: '2026-01-10T09:00:00.000Z',
  guestCount: 2,
};

const SETTINGS = {
  id: 1,
  slug: 'anna-joan',
  title: 'Anna & Joan',
  eventDate: '2026-09-15',
  closingDate: null,
  features: { transportToHotel: true, songRequests: false, allergens: false },
  content: { introductionText: '<p>Hola</p>' },
  photos: ['https://cdn.test/b.jpg', 'https://cdn.test/a.jpg'],
};

const renderTab = () =>
  render(
    <MemoryRouter>
      <App>
        <WeddingsTab />
      </App>
    </MemoryRouter>,
  );

describe('WeddingsTab photo list', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(mock => mock.mockReset());
    mocks.fetchAdminWeddings.mockResolvedValue([WEDDING]);
    mocks.fetchWeddingSettings.mockResolvedValue(SETTINGS);
    mocks.fetchConfirmations.mockResolvedValue([]);
    mocks.updateWeddingSettings.mockResolvedValue(SETTINGS);
  });

  it('hydrates the stored photos and saves them back with the rest of the settings', async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: /Configuració/ }));

    const inputs = await screen.findAllByLabelText(/URL de la foto/);
    expect(inputs.map(input => (input as HTMLInputElement).value)).toEqual([
      'https://cdn.test/b.jpg',
      'https://cdn.test/a.jpg',
    ]);

    await user.click(screen.getByRole('button', { name: 'Desar configuració' }));

    await waitFor(() =>
      expect(mocks.updateWeddingSettings).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ photos: ['https://cdn.test/b.jpg', 'https://cdn.test/a.jpg'] }),
      ),
    );
  });

  it('sends an empty list when the admin removes every photo', async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: /Configuració/ }));
    await screen.findAllByLabelText(/URL de la foto/);

    while (screen.queryAllByRole('button', { name: 'Elimina la foto' }).length > 0) {
      await user.click(screen.getAllByRole('button', { name: 'Elimina la foto' })[0]);
    }
    await user.click(screen.getByRole('button', { name: 'Desar configuració' }));

    await waitFor(() =>
      expect(mocks.updateWeddingSettings).toHaveBeenCalledWith(1, expect.objectContaining({ photos: [] })),
    );
  });
});

describe('WeddingsTab wedding link', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(mock => mock.mockReset());
    mocks.fetchAdminWeddings.mockResolvedValue([WEDDING]);
    mocks.fetchWeddingSettings.mockResolvedValue(SETTINGS);
    mocks.fetchConfirmations.mockResolvedValue([]);
    mocks.updateWeddingSettings.mockResolvedValue(SETTINGS);
  });

  it('links the card to the public wedding page instead of only opening the drawer', async () => {
    renderTab();

    const link = await screen.findByRole('link', { name: /anna-joan/ });

    expect(link).toHaveAttribute('href', expect.stringContaining('#/weddings/anna-joan'));
    expect(link).toHaveAttribute('target', '_blank');
    // A link nested inside the card button would be invalid HTML and swallow the click.
    expect(link.closest('button')).toBeNull();
  });

  it('still opens the manager drawer when the card body is clicked', async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: /Anna & Joan/ }));

    await waitFor(() => expect(mocks.fetchConfirmations).toHaveBeenCalledWith(1));
  });
});
