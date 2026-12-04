import type {
  InvitationFieldsPayload,
  ManagerInvitation,
  ManagerInvitationGuest,
} from '../../../model/wedding.types';

/** Mirrors the API limits. The API stays authoritative; these only catch mistakes early. */
export const INVITATION_LIMITS = {
  label: 200,
  email: 320,
  notes: 2_000,
  guestName: 200,
} as const;

export interface InvitationFormValues {
  label: string;
  email?: string;
  notes?: string;
}

/** Trims the text fields and turns blank optional values into `null`, as the API expects. */
export const toInvitationPayload = (values: InvitationFormValues): InvitationFieldsPayload => ({
  label: values.label.trim(),
  email: values.email?.trim() || null,
  notes: values.notes?.trim() || null,
});

/** Case- and whitespace-insensitive gate of the delete double confirmation. */
export const deleteCodeMatches = (typed: string, code: string): boolean =>
  typed.trim().toLowerCase() === code.trim().toLowerCase();

export const answeredCount = (invitation: ManagerInvitation): number =>
  invitation.guests.filter(guest => guest.attending !== null).length;

/** Every guest name in one line, so a guest can be found without knowing the invitation label. */
export const guestNames = (invitation: ManagerInvitation): string =>
  invitation.guests.map(guest => guest.name).join(', ');

export const isGuestAnswered = (guest: ManagerInvitationGuest): boolean => guest.attending !== null;

/** A live invitation always keeps at least one live guest; the API enforces the same rule. */
export const canRemoveGuest = (invitation: ManagerInvitation): boolean => invitation.guests.length > 1;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Consequences shown in the delete modal, with live counts. */
export const deletionWarning = (invitation: ManagerInvitation): string => {
  const guests = invitation.guests.length;
  const songs = invitation.songRequests.length;

  if (guests === 0 && songs === 0) return 'La invitació no té convidats ni cançons.';

  const parts: string[] = [];
  if (guests > 0) parts.push(plural(guests, 'convidat', 'convidats'));
  if (songs > 0) parts.push(plural(songs, 'cançó', 'cançons'));

  const verb = guests + songs === 1 ? "S'eliminarà" : "S'eliminaran";
  return `${verb} ${parts.join(' i ')}.`;
};

/** Stable, scannable order for a list that can hold a whole guest list. */
export const sortInvitations = (list: ManagerInvitation[]): ManagerInvitation[] =>
  [...list].sort((a, b) => a.label.localeCompare(b.label, 'ca'));
