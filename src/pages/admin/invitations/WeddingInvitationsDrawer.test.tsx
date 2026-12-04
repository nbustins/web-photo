import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ManagerInvitation } from '../../../model/wedding.types';
import { WeddingInvitationsDrawer } from './WeddingInvitationsDrawer';

const mocks = vi.hoisted(() => ({
  fetchManagerInvitations: vi.fn(),
  createManagerInvitation: vi.fn(),
  updateManagerInvitation: vi.fn(),
  deleteManagerInvitation: vi.fn(),
  addManagerGuest: vi.fn(),
  renameManagerGuest: vi.fn(),
  deleteManagerGuest: vi.fn(),
}));

vi.mock('../../../services/wedding/api/manager-invitations.api', () => mocks);

const WEDDING = { id: 1, slug: 'anna-joan', title: 'Anna & Joan' };

const INVITATION: ManagerInvitation = {
  id: 1,
  label: 'Família Garcia',
  email: 'garcia@example.com',
  inviteCode: 'GARCIA01',
  maxAddedGuests: 0,
  notes: null,
  createdAt: '2026-01-10T09:00:00.000Z',
  songRequests: [{ title: 'Boig per tu', artist: 'Sau' }],
  guests: [
    { id: 1, name: 'Maria Garcia', isPredefined: true, attending: true, usesTransportToHotel: null, allergens: [] },
    { id: 2, name: 'Pere Garcia', isPredefined: true, attending: null, usesTransportToHotel: null, allergens: [] },
  ],
};

const renderDrawer = () =>
  render(
    <MemoryRouter>
      <App>
        <WeddingInvitationsDrawer open wedding={WEDDING} onClose={() => {}} />
      </App>
    </MemoryRouter>,
  );

describe('WeddingInvitationsDrawer', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(mock => mock.mockReset());
    mocks.fetchManagerInvitations.mockResolvedValue([INVITATION]);
  });

  it('lists the invitations of the wedding with their code and answers', async () => {
    renderDrawer();

    expect(await screen.findByText('Família Garcia')).toBeInTheDocument();
    expect(screen.getByText('GARCIA01')).toBeInTheDocument();
    expect(screen.getByText('garcia@example.com')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(mocks.fetchManagerInvitations).toHaveBeenCalledWith(1);
  });

  it('lists every guest name in the row so a guest can be found without knowing the invitation', async () => {
    renderDrawer();

    await screen.findByText('Família Garcia');
    expect(screen.getByText('Maria Garcia, Pere Garcia')).toBeInTheDocument();
  });

  it('shows the empty state when the wedding has no invitations', async () => {
    mocks.fetchManagerInvitations.mockResolvedValue([]);
    renderDrawer();

    expect(await screen.findByText('Aquest casament encara no té invitacions.')).toBeInTheDocument();
  });

  it('requires typing the invite code before deleting an invitation', async () => {
    const user = userEvent.setup();
    mocks.deleteManagerInvitation.mockResolvedValue(undefined);

    renderDrawer();
    await screen.findByText('Família Garcia');

    await user.click(screen.getByRole('button', { name: 'Eliminar la invitació Família Garcia' }));
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));

    const deleteButton = await screen.findByRole('button', { name: 'Eliminar' });
    expect(deleteButton).toBeDisabled();

    await user.type(screen.getByLabelText('Codi de la invitació'), 'GARCIA02');
    expect(deleteButton).toBeDisabled();

    await user.clear(screen.getByLabelText('Codi de la invitació'));
    await user.type(screen.getByLabelText('Codi de la invitació'), ' garcia01 ');
    expect(deleteButton).toBeEnabled();

    await user.click(deleteButton);

    await waitFor(() => expect(mocks.deleteManagerInvitation).toHaveBeenCalledWith(1, 1));
  });

  it('warns about the guest and song counts before deleting', async () => {
    const user = userEvent.setup();
    renderDrawer();
    await screen.findByText('Família Garcia');

    await user.click(screen.getByRole('button', { name: 'Eliminar la invitació Família Garcia' }));
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));

    expect(await screen.findByText("S'eliminaran 2 convidats i 1 cançó.")).toBeInTheDocument();
  });

  it('creates an invitation with the trimmed values', async () => {
    const user = userEvent.setup();
    mocks.createManagerInvitation.mockResolvedValue({ ...INVITATION, id: 9, label: 'Família Nou' });

    renderDrawer();
    await screen.findByText('Família Garcia');

    await user.click(screen.getByRole('button', { name: /Nova invitació/ }));
    await user.type(await screen.findByLabelText('Etiqueta'), '  Família Nou  ');
    await user.click(screen.getByRole('button', { name: 'Crear invitació' }));

    await waitFor(() =>
      expect(mocks.createManagerInvitation).toHaveBeenCalledWith(1, {
        label: 'Família Nou',
        email: null,
        notes: null,
      }),
    );
  });

  it('shows maxAddedGuests read-only in the edit modal', async () => {
    const user = userEvent.setup();
    mocks.fetchManagerInvitations.mockResolvedValue([{ ...INVITATION, maxAddedGuests: 2 }]);
    renderDrawer();
    await screen.findByText('Família Garcia');

    await user.click(screen.getByRole('button', { name: 'Editar la invitació Família Garcia' }));

    expect(
      await screen.findByText('El calcula el servidor a partir dels convidats.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  });

  it('blocks removing the last guest of an invitation', async () => {
    const user = userEvent.setup();
    mocks.fetchManagerInvitations.mockResolvedValue([
      { ...INVITATION, guests: [INVITATION.guests[0]] },
    ]);

    renderDrawer();
    await screen.findByText('Família Garcia');

    await user.click(screen.getByRole('button', { name: 'Convidats de Família Garcia' }));

    expect(await screen.findByRole('button', { name: 'Eliminar Maria Garcia' })).toBeDisabled();
  });

  it('adds a guest and shows it without refetching', async () => {
    const user = userEvent.setup();
    mocks.addManagerGuest.mockResolvedValue({
      id: 3,
      name: 'Joana Nova',
      isPredefined: true,
      attending: null,
      usesTransportToHotel: null,
      allergens: [],
    });

    renderDrawer();
    await screen.findByText('Família Garcia');

    await user.click(screen.getByRole('button', { name: 'Convidats de Família Garcia' }));
    await user.type(await screen.findByLabelText('Nom del nou convidat'), 'Joana Nova');
    await user.click(screen.getByRole('button', { name: /Afegir convidat/ }));

    expect(await screen.findByText('Joana Nova')).toBeInTheDocument();
    expect(mocks.addManagerGuest).toHaveBeenCalledWith(1, 1, 'Joana Nova');
  });
});
