import { setupServer } from 'msw/node';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../mock.db';
import { invitationFixtures, weddingFixtures } from '../fixtures/wedding.fixtures';
import { weddingInvitationHandlers } from './wedding-invitations.handlers';
import { weddingHandlers } from './wedding.handlers';

const BASE = 'http://localhost:5099';
/** Same order as src/mocks/handlers.ts: nested invitation paths before `/api/weddings/:weddingId`. */
const server = setupServer(...weddingInvitationHandlers, ...weddingHandlers);

const call = (path: string, init?: RequestInit) => fetch(`${BASE}${path}`, init);
const json = (body: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

describe('wedding invitations MSW handlers', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());

  beforeEach(() => {
    db.weddings = structuredClone(weddingFixtures);
    db.invitations = structuredClone(invitationFixtures);
  });

  it('creates an invitation with a generated code and a Location header', async () => {
    const response = await call(
      '/api/weddings/1/invitations',
      json({ label: '  Família Nou  ', email: '  ', maxAddedGuests: 9, notes: null }),
    );
    const body = (await response.json()) as {
      id: number;
      label: string;
      email: string | null;
      inviteCode: string;
      maxAddedGuests: number;
    };

    expect(response.status).toBe(201);
    expect(body).toMatchObject({ label: 'Família Nou', email: null, maxAddedGuests: 0 });
    expect(body.inviteCode).toMatch(/^[A-Z2-9]{8}$/);
    expect(response.headers.get('Location')).toBe(`/api/weddings/1/invitations/${body.id}`);
  });

  it('rejects an invitation without a label', async () => {
    const response = await call('/api/weddings/1/invitations', json({ label: '   ' }));
    const body = (await response.json()) as { errorCode: string; errors: Record<string, string[]> };

    expect(response.status).toBe(400);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(Object.keys(body.errors)).toEqual(['label']);
  });

  it('returns WEDDING_NOT_FOUND for an unknown wedding', async () => {
    const response = await call('/api/weddings/999/invitations', json({ label: 'X' }));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({ errorCode: 'WEDDING_NOT_FOUND' });
  });

  it('updates the invitation fields but never the invite code', async () => {
    const response = await call(
      '/api/weddings/1/invitations/1',
      json({ label: 'Família Garcia nova', email: 'nou@example.com', maxAddedGuests: 1, notes: 'Nota' }, 'PUT'),
    );
    const body = (await response.json()) as {
      label: string;
      email: string;
      inviteCode: string;
      notes: string;
      maxAddedGuests: number;
    };

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      label: 'Família Garcia nova',
      email: 'nou@example.com',
      notes: 'Nota',
      inviteCode: 'GARCIA01',
    });
    // The body asked for 1; the server derives it from the three predefined guests instead.
    expect(body.maxAddedGuests).toBe(3);
  });

  it('derives maxAddedGuests from the live predefined guests', async () => {
    const created = (await (
      await call('/api/weddings/1/invitations', json({ label: 'Família Nova' }))
    ).json()) as { id: number; maxAddedGuests: number };
    expect(created.maxAddedGuests).toBe(0);

    const first = await call(`/api/weddings/1/invitations/${created.id}/guests`, json({ name: 'Primer' }));
    expect(first.status).toBe(201);
    const second = await call(`/api/weddings/1/invitations/${created.id}/guests`, json({ name: 'Segon' }));
    expect(second.status).toBe(201);

    const afterAdd = (await (await call('/api/weddings/1')).json()) as {
      invitations: { id: number; maxAddedGuests: number }[];
    };
    expect(afterAdd.invitations.find(invitation => invitation.id === created.id)?.maxAddedGuests).toBe(2);

    const removed = (await second.json()) as { id: number };
    await call(`/api/weddings/1/invitations/${created.id}/guests/${removed.id}`, { method: 'DELETE' });

    const afterDelete = (await (await call('/api/weddings/1')).json()) as {
      invitations: { id: number; maxAddedGuests: number }[];
    };
    expect(afterDelete.invitations.find(invitation => invitation.id === created.id)?.maxAddedGuests).toBe(1);
  });

  it('does not count RSVP companions in the derived maxAddedGuests', async () => {
    // Invitation 3 has two predefined guests and one companion added by the family.
    const detail = (await (await call('/api/weddings/2')).json()) as {
      invitations: { id: number; maxAddedGuests: number }[];
    };

    expect(detail.invitations.find(invitation => invitation.id === 3)?.maxAddedGuests).toBe(2);
  });

  it('returns INVITATION_NOT_FOUND when updating an invitation of another wedding', async () => {
    const response = await call(
      '/api/weddings/2/invitations/1',
      json({ label: 'X', email: null, notes: null }, 'PUT'),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({ errorCode: 'INVITATION_NOT_FOUND' });
  });

  it('soft-deletes an invitation and hides it from every read', async () => {
    const response = await call('/api/weddings/1/invitations/1', { method: 'DELETE' });
    expect(response.status).toBe(204);

    const detail = (await (await call('/api/weddings/1')).json()) as { invitations: { id: number }[] };
    expect(detail.invitations.map(invitation => invitation.id)).not.toContain(1);

    const confirmations = (await (await call('/api/weddings/1/confirmations/list')).json()) as {
      invitationId: number;
    }[];
    expect(confirmations.some(row => row.invitationId === 1)).toBe(false);

    const publicInvite = await call('/api/public/weddings/anna-joan/invites/GARCIA01');
    expect(publicInvite.status).toBe(404);

    const weddings = (await (await call('/api/weddings')).json()) as { id: number; guestCount: number }[];
    expect(weddings.find(wedding => wedding.id === 1)?.guestCount).toBe(3);
  });

  it('rejects deleting an invitation twice', async () => {
    await call('/api/weddings/1/invitations/1', { method: 'DELETE' });
    const response = await call('/api/weddings/1/invitations/1', { method: 'DELETE' });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({ errorCode: 'INVITATION_ALREADY_DELETED' });
  });

  it('adds a predefined guest with no answer', async () => {
    const response = await call(
      '/api/weddings/1/invitations/1/guests',
      json({ name: '  Joana Nova  ' }),
    );
    const body = (await response.json()) as {
      id: number;
      name: string;
      isPredefined: boolean;
      attending: boolean | null;
      allergens: string[];
    };

    expect(response.status).toBe(201);
    expect(body).toMatchObject({ name: 'Joana Nova', isPredefined: true, attending: null, allergens: [] });
    expect(response.headers.get('Location')).toBe(`/api/weddings/1/invitations/1/guests/${body.id}`);

    const detail = (await (await call('/api/weddings/1')).json()) as {
      invitations: { id: number; guests: { id: number }[] }[];
    };
    expect(detail.invitations.find(invitation => invitation.id === 1)?.guests.map(guest => guest.id)).toContain(body.id);
  });

  it('rejects a guest without a name', async () => {
    const response = await call('/api/weddings/1/invitations/1/guests', json({ name: '' }));
    const body = (await response.json()) as { errors: Record<string, string[]> };

    expect(response.status).toBe(400);
    expect(Object.keys(body.errors)).toEqual(['name']);
  });

  it('renames a guest and keeps its answer', async () => {
    const response = await call(
      '/api/weddings/1/invitations/2/guests/4',
      json({ name: 'Laia López Puig' }, 'PATCH'),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ name: 'Laia López Puig', attending: true });
  });

  it('returns GUEST_NOT_FOUND for a guest of another invitation', async () => {
    const response = await call(
      '/api/weddings/1/invitations/2/guests/1',
      json({ name: 'X' }, 'PATCH'),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({ errorCode: 'GUEST_NOT_FOUND' });
  });

  it('soft-deletes a guest and hides it from the invitation', async () => {
    const response = await call('/api/weddings/1/invitations/1/guests/2', { method: 'DELETE' });
    expect(response.status).toBe(204);

    const detail = (await (await call('/api/weddings/1')).json()) as {
      invitations: { id: number; guests: { id: number }[] }[];
    };
    expect(detail.invitations.find(invitation => invitation.id === 1)?.guests.map(guest => guest.id)).not.toContain(2);

    const again = await call('/api/weddings/1/invitations/1/guests/2', { method: 'DELETE' });
    expect(again.status).toBe(409);
    await expect(again.json()).resolves.toMatchObject({ errorCode: 'GUEST_ALREADY_DELETED' });
  });

  it('refuses to delete the last live guest of an invitation', async () => {
    const response = await call('/api/weddings/2/invitations/5/guests/13', { method: 'DELETE' });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({ errorCode: 'INVITATION_REQUIRES_GUEST' });
  });
});
