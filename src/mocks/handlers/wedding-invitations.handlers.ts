import { http, HttpResponse } from 'msw';
import { db, nextId } from '../mock.db';
import type { MockInvitation, MockInvitationGuest, MockWedding } from '../fixtures/wedding.fixtures';
import { api, delay, isoUtc, problem, validationProblem } from '../mock.utils';

/**
 * Admin-only invitation management. Like the rest of the mock, no handler checks the
 * Authorization header: the real API enforces `AdminOnly` on every mutation, and the panel
 * that calls them already requires an admin session.
 */

/** Proposed wire limits, mirrored in docs/contracts/manager-invitations.json. */
const MAX_LABEL = 200;
const MAX_EMAIL = 320;
const MAX_NOTES = 2_000;
const MAX_GUEST_NAME = 200;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const isLive = <T extends { deletedAt?: string | null }>(row: T) => !row.deletedAt;

const weddingOf = (weddingId: number) => db.weddings.find(wedding => wedding.id === weddingId);

const liveInvitationsOf = (weddingId: number) =>
  db.invitations.filter(invitation => invitation.weddingId === weddingId && isLive(invitation));

const findInvitation = (weddingId: number, invitationId: number) =>
  liveInvitationsOf(weddingId).find(invitation => invitation.id === invitationId);

const liveGuestsOf = (invitation: MockInvitation) => invitation.guests.filter(isLive);

/**
 * `maxAddedGuests` is server-derived: one allowed companion per live predefined guest.
 * Counting only predefined guests keeps it stable — companions added through the RSVP page
 * (`isPredefined: false`) never raise their own allowance. Mirrored by the backend task in
 * docs/contracts/manager-invitations.json (`x-backend-tasks.derivedMaxAddedGuests`).
 */
export const deriveMaxAddedGuests = (invitation: MockInvitation): number =>
  liveGuestsOf(invitation).filter(guest => guest.isPredefined).length;

/** Unique invite code with the wedding's configured length (the API generates it, never the UI). */
function generateInviteCode(wedding: MockWedding): string {
  const length = Math.min(Math.max(wedding.codeLength ?? 6, 6), 12);
  const taken = new Set(db.invitations.map(invitation => invitation.inviteCode));
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!taken.has(code)) return code;
  }
  throw new Error('No invite code could be generated.');
}

const guestDto = (guest: MockInvitationGuest) => ({
  id: guest.id,
  name: guest.name,
  isPredefined: guest.isPredefined,
  attending: guest.attending,
  usesTransportToHotel: guest.usesTransportToHotel,
  allergens: guest.allergens,
});

const invitationSummary = (invitation: MockInvitation) => ({
  id: invitation.id,
  label: invitation.label,
  email: invitation.email,
  inviteCode: invitation.inviteCode,
  maxAddedGuests: invitation.maxAddedGuests,
  notes: invitation.notes,
  createdAt: invitation.createdAt,
  songRequests: invitation.songRequests,
  guests: liveGuestsOf(invitation).map(guestDto),
});

const trimmed = (raw: unknown) => (typeof raw === 'string' ? raw.trim() : '');

interface InvitationFields {
  label: string;
  email: string | null;
  notes: string | null;
}

/** Mirrors the API validation: label required, email/notes optional and nullable. */
function parseInvitationFields(raw: unknown): { fields: InvitationFields; errors: Record<string, string[]> } {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const errors: Record<string, string[]> = {};

  const label = trimmed(body.label);
  if (!label) errors.label = ['Label is required.'];
  else if (label.length > MAX_LABEL) errors.label = [`Label must be at most ${MAX_LABEL} characters.`];

  const email = trimmed(body.email);
  if (email.length > MAX_EMAIL) {
    errors.email = [`Email must be at most ${MAX_EMAIL} characters.`];
  } else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = ['Email must be a valid address.'];
  }

  const notes = trimmed(body.notes);
  if (notes.length > MAX_NOTES) errors.notes = [`Notes must be at most ${MAX_NOTES} characters.`];

  return {
    fields: {
      label,
      email: email || null,
      notes: notes || null,
    },
    errors,
  };
}

function parseGuestName(raw: unknown): { name: string; errors: Record<string, string[]> } {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const name = trimmed(body.name);
  if (!name) return { name, errors: { name: ['Name is required.'] } };
  if (name.length > MAX_GUEST_NAME) {
    return { name, errors: { name: [`Name must be at most ${MAX_GUEST_NAME} characters.`] } };
  }
  return { name, errors: {} };
}

const notFound = (errorCode: 'WEDDING_NOT_FOUND' | 'INVITATION_NOT_FOUND' | 'GUEST_NOT_FOUND', detail: string) =>
  problem(404, errorCode, detail);

export const weddingInvitationHandlers = [
  http.post(api('/api/weddings/:weddingId/invitations'), async ({ params, request }) => {
    await delay(400);
    const wedding = weddingOf(Number(params.weddingId));
    if (!wedding) return notFound('WEDDING_NOT_FOUND', "No s'ha trobat la boda.");

    const { fields, errors } = parseInvitationFields(await request.json());
    if (Object.keys(errors).length > 0) return validationProblem(errors);

    const invitation: MockInvitation = {
      id: nextId('invitation'),
      weddingId: wedding.id,
      label: fields.label,
      email: fields.email,
      inviteCode: generateInviteCode(wedding),
      maxAddedGuests: 0,
      notes: fields.notes,
      songRequests: [],
      createdAt: isoUtc(new Date()),
      guests: [],
    };
    db.invitations.push(invitation);

    return HttpResponse.json(invitationSummary(invitation), {
      status: 201,
      headers: { Location: `/api/weddings/${wedding.id}/invitations/${invitation.id}` },
    });
  }),

  http.put(api('/api/weddings/:weddingId/invitations/:invitationId'), async ({ params, request }) => {
    await delay(400);
    const wedding = weddingOf(Number(params.weddingId));
    if (!wedding) return notFound('WEDDING_NOT_FOUND', "No s'ha trobat la boda.");

    const invitation = findInvitation(wedding.id, Number(params.invitationId));
    if (!invitation) return notFound('INVITATION_NOT_FOUND', "No s'ha trobat la invitació.");

    const { fields, errors } = parseInvitationFields(await request.json());
    if (Object.keys(errors).length > 0) return validationProblem(errors);

    invitation.label = fields.label;
    invitation.email = fields.email;
    invitation.notes = fields.notes;
    // Server-derived, never taken from the body (docs/contracts/manager-invitations.json).
    invitation.maxAddedGuests = deriveMaxAddedGuests(invitation);

    return HttpResponse.json(invitationSummary(invitation));
  }),

  http.delete(api('/api/weddings/:weddingId/invitations/:invitationId'), async ({ params }) => {
    await delay(400);
    const wedding = weddingOf(Number(params.weddingId));
    if (!wedding) return notFound('WEDDING_NOT_FOUND', "No s'ha trobat la boda.");

    const invitation = db.invitations.find(
      row => row.weddingId === wedding.id && row.id === Number(params.invitationId),
    );
    if (!invitation) return notFound('INVITATION_NOT_FOUND', "No s'ha trobat la invitació.");
    if (invitation.deletedAt) {
      return problem(409, 'INVITATION_ALREADY_DELETED', 'Aquesta invitació ja s’ha eliminat.');
    }

    const deletedAt = isoUtc(new Date());
    invitation.deletedAt = deletedAt;
    invitation.guests.forEach(guest => {
      guest.deletedAt ??= deletedAt;
    });

    return new HttpResponse(null, { status: 204 });
  }),

  http.post(api('/api/weddings/:weddingId/invitations/:invitationId/guests'), async ({ params, request }) => {
    await delay(350);
    const wedding = weddingOf(Number(params.weddingId));
    if (!wedding) return notFound('WEDDING_NOT_FOUND', "No s'ha trobat la boda.");

    const invitation = findInvitation(wedding.id, Number(params.invitationId));
    if (!invitation) return notFound('INVITATION_NOT_FOUND', "No s'ha trobat la invitació.");

    const { name, errors } = parseGuestName(await request.json());
    if (Object.keys(errors).length > 0) return validationProblem(errors);

    // A manager-added guest is a predefined guest: the RSVP page never offers it as a removable
    // addition, and it carries no answer, transport or allergens yet.
    const guest: MockInvitationGuest = {
      id: nextId('guest'),
      name,
      isPredefined: true,
      attending: null,
      usesTransportToHotel: null,
      allergens: [],
    };
    invitation.guests.push(guest);
    invitation.maxAddedGuests = deriveMaxAddedGuests(invitation);

    return HttpResponse.json(guestDto(guest), {
      status: 201,
      headers: { Location: `/api/weddings/${wedding.id}/invitations/${invitation.id}/guests/${guest.id}` },
    });
  }),

  http.patch(api('/api/weddings/:weddingId/invitations/:invitationId/guests/:guestId'), async ({ params, request }) => {
    await delay(350);
    const wedding = weddingOf(Number(params.weddingId));
    if (!wedding) return notFound('WEDDING_NOT_FOUND', "No s'ha trobat la boda.");

    const invitation = findInvitation(wedding.id, Number(params.invitationId));
    if (!invitation) return notFound('INVITATION_NOT_FOUND', "No s'ha trobat la invitació.");

    const guestId = Number(params.guestId);
    const guest = liveGuestsOf(invitation).find(row => row.id === guestId);
    if (!guest) {
      if (invitation.guests.some(row => row.id === guestId)) {
        return problem(409, 'GUEST_ALREADY_DELETED', 'Aquest convidat ja s’ha eliminat.');
      }
      return notFound('GUEST_NOT_FOUND', "No s'ha trobat el convidat.");
    }

    const { name, errors } = parseGuestName(await request.json());
    if (Object.keys(errors).length > 0) return validationProblem(errors);

    // Only the name changes: the guest's answer, transport and allergens stay untouched.
    guest.name = name;
    return HttpResponse.json(guestDto(guest));
  }),

  http.delete(api('/api/weddings/:weddingId/invitations/:invitationId/guests/:guestId'), async ({ params }) => {
    await delay(350);
    const wedding = weddingOf(Number(params.weddingId));
    if (!wedding) return notFound('WEDDING_NOT_FOUND', "No s'ha trobat la boda.");

    const invitation = findInvitation(wedding.id, Number(params.invitationId));
    if (!invitation) return notFound('INVITATION_NOT_FOUND', "No s'ha trobat la invitació.");

    const guestId = Number(params.guestId);
    const guest = liveGuestsOf(invitation).find(row => row.id === guestId);
    if (!guest) {
      if (invitation.guests.some(row => row.id === guestId)) {
        return problem(409, 'GUEST_ALREADY_DELETED', 'Aquest convidat ja s’ha eliminat.');
      }
      return notFound('GUEST_NOT_FOUND', "No s'ha trobat el convidat.");
    }

    if (liveGuestsOf(invitation).length <= 1) {
      return problem(409, 'INVITATION_REQUIRES_GUEST', 'Una invitació ha de tenir com a mínim un convidat.');
    }

    guest.deletedAt = isoUtc(new Date());
    invitation.maxAddedGuests = deriveMaxAddedGuests(invitation);
    return new HttpResponse(null, { status: 204 });
  }),
];
