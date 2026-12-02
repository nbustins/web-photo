import { apiGet, apiPostForm, apiPut } from '../../api.client';
import type { WeddingFeatures, WeddingContent, UpdateWeddingSettingsPayload, SongRequest, InvitationSongs } from '../../../model/wedding.types';

export interface AdminWedding {
  id: number;
  slug: string;
  title: string;
  eventDate: string | null;
  closingDate: string | null;
  createdAt: string;
  guestCount: number;
}

export function fetchAdminWeddings(): Promise<AdminWedding[]> {
  return apiGet<AdminWedding[]>('/api/weddings');
}

export interface CreateWeddingPayload {
  slug: string;
  title: string;
  eventDate?: string | null;   // YYYY-MM-DD
  closingDate?: string | null; // ISO datetime
  codeLength?: number;
}

export interface CreateWeddingOptions {
  features?: WeddingFeatures;
  content?: WeddingContent;
  /** Photo URLs in display order; always serialized (an empty array means no photos). */
  photos?: string[];
}

/**
 * POST /api/weddings — multipart: `wedding` = JSON payload (which also carries the optional
 * `content` object and the ordered `photos` array), `guestFile` = optional Excel with guests,
 * optional `features` (JSON string).
 */
export function createAdminWedding(
  payload: CreateWeddingPayload,
  guestFile?: File,
  options: CreateWeddingOptions = {},
): Promise<unknown> {
  const form = new FormData();
  form.append('wedding', JSON.stringify({
    ...payload,
    ...(options.content ? { content: options.content } : {}),
    // Always present: the list has no ids, so its position in this array is the display order.
    photos: options.photos ?? [],
  }));
  if (options.features) form.append('features', JSON.stringify(options.features));
  if (guestFile) form.append('guestFile', guestFile);
  return apiPostForm<unknown>('/api/weddings', form);
}

export interface WeddingSettingsDto {
  id: number;
  slug: string;
  title: string;
  eventDate: string | null;
  closingDate: string | null;
  features: WeddingFeatures;
  content: WeddingContent;
  /**
   * Photo URLs in display order. The backend maps `WeddingDetailDto.Photos` to a non-null
   * `List<string>`, so a fetched wedding always carries an array (empty when it has no photos).
   */
  photos: string[];
}

/** GET /api/weddings/{id} — feature flags, content and ordered photos of one wedding (plus its invitations). */
export function fetchWeddingSettings(id: number): Promise<WeddingSettingsDto> {
  return apiGet<WeddingSettingsDto>(`/api/weddings/${id}`);
}

/** PUT /api/weddings/{id}/settings — replaces the feature flags, the wedding content and the photo list. */
export function updateWeddingSettings(id: number, payload: UpdateWeddingSettingsPayload): Promise<WeddingSettingsDto> {
  return apiPut<WeddingSettingsDto, UpdateWeddingSettingsPayload>(`/api/weddings/${id}/settings`, payload);
}

interface WeddingDetailDto {
  invitations: { id: number; label: string; songRequests?: SongRequest[] | null }[] | null;
}

/** GET /api/weddings/{id} — the only manager-readable source of per-invitation song requests. */
export async function fetchInvitationSongs(id: number): Promise<InvitationSongs[]> {
  const dto = await apiGet<WeddingDetailDto>(`/api/weddings/${id}`);
  return (dto.invitations ?? []).map(invitation => ({
    invitationId: invitation.id,
    label: invitation.label,
    songRequests: invitation.songRequests ?? [],
  }));
}
