import { describe, expect, it } from 'vitest';
import type { ManagerInvitation, ManagerInvitationGuest } from '../../../model/wedding.types';
import {
  answeredCount,
  canRemoveGuest,
  deleteCodeMatches,
  deletionWarning,
  sortInvitations,
  toInvitationPayload,
} from './invitations.utils';

const guest = (id: number, attending: boolean | null = null): ManagerInvitationGuest => ({
  id,
  name: `Convidat ${id}`,
  isPredefined: true,
  attending,
  usesTransportToHotel: null,
  allergens: [],
});

const invitation = (overrides: Partial<ManagerInvitation> = {}): ManagerInvitation => ({
  id: 1,
  label: 'Família Garcia',
  email: null,
  inviteCode: 'GARCIA01',
  maxAddedGuests: 0,
  notes: null,
  createdAt: '2026-01-10T09:00:00.000Z',
  songRequests: [],
  guests: [],
  ...overrides,
});

describe('invitation form payload', () => {
  it('trims the text fields and turns blanks into null', () => {
    expect(
      toInvitationPayload({
        label: '  Família Garcia  ',
        email: '  garcia@example.com ',
        notes: '  Hola  ',
      }),
    ).toEqual({
      label: 'Família Garcia',
      email: 'garcia@example.com',
      notes: 'Hola',
    });
  });

  it('defaults the optional fields', () => {
    expect(toInvitationPayload({ label: 'X' })).toEqual({
      label: 'X',
      email: null,
      notes: null,
    });
  });

  it('never sends maxAddedGuests — the API derives it', () => {
    expect(toInvitationPayload({ label: 'X' })).not.toHaveProperty('maxAddedGuests');
  });
});

describe('delete double confirmation', () => {
  it('matches the invite code ignoring case and surrounding spaces', () => {
    expect(deleteCodeMatches(' garcia01 ', 'GARCIA01')).toBe(true);
  });

  it('rejects a different code', () => {
    expect(deleteCodeMatches('GARCIA02', 'GARCIA01')).toBe(false);
    expect(deleteCodeMatches('', 'GARCIA01')).toBe(false);
  });
});

describe('guest counts', () => {
  it('counts only answered guests', () => {
    expect(answeredCount(invitation({ guests: [guest(1, true), guest(2, null), guest(3, false)] }))).toBe(2);
  });

  it('blocks removing the last guest', () => {
    expect(canRemoveGuest(invitation({ guests: [guest(1)] }))).toBe(false);
    expect(canRemoveGuest(invitation({ guests: [guest(1), guest(2)] }))).toBe(true);
  });
});

describe('deletion warning', () => {
  it('uses the plural form with both counts', () => {
    expect(
      deletionWarning(
        invitation({
          guests: [guest(1), guest(2)],
          songRequests: [
            { title: 'A', artist: null },
            { title: 'B', artist: null },
          ],
        }),
      ),
    ).toBe("S'eliminaran 2 convidats i 2 cançons.");
  });

  it('uses the singular form for one item', () => {
    expect(deletionWarning(invitation({ guests: [guest(1)] }))).toBe("S'eliminarà 1 convidat.");
    expect(deletionWarning(invitation({ songRequests: [{ title: 'A', artist: null }] }))).toBe(
      "S'eliminarà 1 cançó.",
    );
  });

  it('handles an empty invitation', () => {
    expect(deletionWarning(invitation())).toBe('La invitació no té convidats ni cançons.');
  });
});

describe('sorting', () => {
  it('sorts by label without mutating the input', () => {
    const list = [invitation({ id: 1, label: 'Zeta' }), invitation({ id: 2, label: 'Alfa' })];
    const sorted = sortInvitations(list);

    expect(sorted.map(invitation => invitation.label)).toEqual(['Alfa', 'Zeta']);
    expect(list.map(invitation => invitation.label)).toEqual(['Zeta', 'Alfa']);
  });
});
