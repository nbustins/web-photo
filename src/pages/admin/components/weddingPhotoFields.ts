import type { FormRule } from 'antd';

/**
 * Wire limits of the wedding photo list (`photos` on create and on `PUT .../settings`).
 * The backend enforces `WeddingFieldLimits.MaxPhotosPerWedding = 5`; its published OpenAPI
 * still says 50, so this follows the enforced code, not the stale doc.
 */
export const MAX_WEDDING_PHOTOS = 5;
export const MAX_WEDDING_PHOTO_URL_LENGTH = 2_000;

/** Absolute `http://` or `https://` URL, the only shape the API accepts for a photo. */
export const isAbsoluteHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

/** Stored list -> form value. A wedding without photos edits as an empty list, never `undefined`. */
export const toPhotoFormValues = (photos?: string[] | null): string[] => photos ?? [];

/**
 * Form value -> wire list. Always an array: the PUT replaces the whole list, so an empty array is
 * how every photo gets removed. Entries are trimmed and blank rows are dropped (the API rejects
 * blanks, and the form validator already blocks submitting one).
 */
export const toWirePhotos = (photos?: (string | null | undefined)[] | null): string[] =>
  (photos ?? [])
    .map(photo => (photo ?? '').trim())
    .filter(Boolean);

/** Catalan validation message for one photo URL, or `null` when it is valid. */
export const photoUrlError = (value?: string | null): string | null => {
  const url = (value ?? '').trim();
  if (!url) return 'No es poden desar fotos buides';
  if (url.length > MAX_WEDDING_PHOTO_URL_LENGTH) return `Màxim ${MAX_WEDDING_PHOTO_URL_LENGTH} caràcters`;
  if (!isAbsoluteHttpUrl(url)) return 'Ha de ser una URL http o https';
  return null;
};

/**
 * Shared `Form.Item` rules for the photo list: at most 5 entries and every entry a valid URL.
 * Duplicates are allowed — the API does not block them either.
 */
export const weddingPhotoRules: FormRule[] = [
  {
    validator: (_rule, value?: string[]) => {
      const photos = value ?? [];
      if (photos.length > MAX_WEDDING_PHOTOS) {
        return Promise.reject(new Error(`Màxim ${MAX_WEDDING_PHOTOS} fotos`));
      }
      const invalid = photos.findIndex(photo => photoUrlError(photo) !== null);
      if (invalid >= 0) {
        return Promise.reject(new Error(`Foto ${invalid + 1}: ${photoUrlError(photos[invalid])}`));
      }
      return Promise.resolve();
    },
  },
];
