import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../../api.client';
import type {
  InvitationFieldsPayload,
  ManagerInvitation,
  ManagerInvitationGuest,
  SongRequest,
} from '../../../model/wedding.types';

interface InvitationSummaryDto {
  id: number;
  label: string;
  email: string | null;
  inviteCode: string;
  maxAddedGuests: number;
  notes: string | null;
  createdAt: string;
  songRequests?: SongRequest[] | null;
  guests?: GuestDetailDto[] | null;
}

interface GuestDetailDto {
  id: number;
  name: string;
  isPredefined: boolean;
  attending: boolean | null;
  usesTransportToHotel?: boolean | null;
  allergens?: string[] | null;
}

interface WeddingDetailDto {
  invitations?: InvitationSummaryDto[] | null;
}

const invitationsPath = (weddingId: number) => `/api/weddings/${weddingId}/invitations`;
const invitationPath = (weddingId: number, invitationId: number) =>
  `${invitationsPath(weddingId)}/${invitationId}`;
const guestsPath = (weddingId: number, invitationId: number) =>
  `${invitationPath(weddingId, invitationId)}/guests`;

const mapGuest = (dto: GuestDetailDto): ManagerInvitationGuest => ({
  id: dto.id,
  name: dto.name,
  isPredefined: dto.isPredefined,
  attending: dto.attending,
  usesTransportToHotel: dto.usesTransportToHotel ?? null,
  allergens: dto.allergens ?? [],
});

const mapInvitation = (dto: InvitationSummaryDto): ManagerInvitation => ({
  id: dto.id,
  label: dto.label,
  email: dto.email,
  inviteCode: dto.inviteCode,
  maxAddedGuests: dto.maxAddedGuests,
  notes: dto.notes,
  createdAt: dto.createdAt,
  songRequests: dto.songRequests ?? [],
  guests: (dto.guests ?? []).map(mapGuest),
});

/**
 * GET /api/weddings/{weddingId} — the only admin-readable list of invitations. The backend
 * already excludes soft-deleted invitations and guests, so this maps straight through.
 */
export async function fetchManagerInvitations(weddingId: number): Promise<ManagerInvitation[]> {
  const dto = await apiGet<WeddingDetailDto>(`/api/weddings/${weddingId}`);
  return (dto.invitations ?? []).map(mapInvitation);
}

/** POST /api/weddings/{weddingId}/invitations — 201 with the created invitation. */
export async function createManagerInvitation(
  weddingId: number,
  payload: InvitationFieldsPayload,
): Promise<ManagerInvitation> {
  const dto = await apiPost<InvitationSummaryDto, InvitationFieldsPayload>(invitationsPath(weddingId), payload);
  return mapInvitation(dto);
}

/** PUT /api/weddings/{weddingId}/invitations/{invitationId} — 200 with the updated invitation. */
export async function updateManagerInvitation(
  weddingId: number,
  invitationId: number,
  payload: InvitationFieldsPayload,
): Promise<ManagerInvitation> {
  const dto = await apiPut<InvitationSummaryDto, InvitationFieldsPayload>(
    invitationPath(weddingId, invitationId),
    payload,
  );
  return mapInvitation(dto);
}

/** DELETE /api/weddings/{weddingId}/invitations/{invitationId} — 204, soft delete. */
export function deleteManagerInvitation(weddingId: number, invitationId: number): Promise<void> {
  return apiDelete<void>(invitationPath(weddingId, invitationId));
}

/** POST /api/weddings/{weddingId}/invitations/{invitationId}/guests — 201 with the created guest. */
export async function addManagerGuest(
  weddingId: number,
  invitationId: number,
  name: string,
): Promise<ManagerInvitationGuest> {
  const dto = await apiPost<GuestDetailDto, { name: string }>(guestsPath(weddingId, invitationId), { name });
  return mapGuest(dto);
}

/** PATCH /api/weddings/{weddingId}/invitations/{invitationId}/guests/{guestId} — renames one guest. */
export async function renameManagerGuest(
  weddingId: number,
  invitationId: number,
  guestId: number,
  name: string,
): Promise<ManagerInvitationGuest> {
  const dto = await apiPatch<GuestDetailDto, { name: string }>(
    `${guestsPath(weddingId, invitationId)}/${guestId}`,
    { name },
  );
  return mapGuest(dto);
}

/** DELETE /api/weddings/{weddingId}/invitations/{invitationId}/guests/{guestId} — 204, soft delete. */
export function deleteManagerGuest(
  weddingId: number,
  invitationId: number,
  guestId: number,
): Promise<void> {
  return apiDelete<void>(`${guestsPath(weddingId, invitationId)}/${guestId}`);
}
