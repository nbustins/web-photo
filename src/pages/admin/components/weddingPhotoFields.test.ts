import { describe, expect, it } from 'vitest';
import type { FormRule } from 'antd';
import {
  MAX_WEDDING_PHOTOS,
  MAX_WEDDING_PHOTO_URL_LENGTH,
  isAbsoluteHttpUrl,
  photoUrlError,
  toPhotoFormValues,
  toWirePhotos,
  weddingPhotoRules,
} from './weddingPhotoFields';

const validator = (value: unknown) =>
  Promise.resolve((weddingPhotoRules[0] as FormRule & { validator: (rule: unknown, value: unknown) => Promise<void> })
    .validator({}, value));

describe('wedding photo helpers', () => {
  describe('isAbsoluteHttpUrl', () => {
    it('accepts absolute http and https URLs', () => {
      expect(isAbsoluteHttpUrl('http://cdn.test/a.jpg')).toBe(true);
      expect(isAbsoluteHttpUrl('https://cdn.test/a.jpg')).toBe(true);
    });

    it('rejects relative URLs and other schemes', () => {
      expect(isAbsoluteHttpUrl('/photos/a.jpg')).toBe(false);
      expect(isAbsoluteHttpUrl('ftp://cdn.test/a.jpg')).toBe(false);
      expect(isAbsoluteHttpUrl('not-a-url')).toBe(false);
    });
  });

  describe('toPhotoFormValues', () => {
    it('edits a missing or null list as an empty list', () => {
      expect(toPhotoFormValues(undefined)).toEqual([]);
      expect(toPhotoFormValues(null)).toEqual([]);
    });

    it('keeps the stored order', () => {
      expect(toPhotoFormValues(['https://cdn.test/2.jpg', 'https://cdn.test/1.jpg'])).toEqual([
        'https://cdn.test/2.jpg',
        'https://cdn.test/1.jpg',
      ]);
    });
  });

  describe('toWirePhotos', () => {
    it('trims entries and keeps the display order', () => {
      expect(toWirePhotos([' https://cdn.test/b.jpg ', 'https://cdn.test/a.jpg '])).toEqual([
        'https://cdn.test/b.jpg',
        'https://cdn.test/a.jpg',
      ]);
    });

    it('always returns an array, empty when nothing is left', () => {
      expect(toWirePhotos(undefined)).toEqual([]);
      expect(toWirePhotos([])).toEqual([]);
      expect(toWirePhotos(['  ', null, undefined])).toEqual([]);
    });
  });

  describe('photoUrlError', () => {
    it('accepts a valid absolute http(s) URL', () => {
      expect(photoUrlError('https://cdn.test/a.jpg')).toBeNull();
      const prefix = 'https://cdn.test/';
      expect(photoUrlError(prefix + 'a'.repeat(MAX_WEDDING_PHOTO_URL_LENGTH - prefix.length))).toBeNull();
    });

    it('rejects blank entries', () => {
      expect(photoUrlError('')).toBe('No es poden desar fotos buides');
      expect(photoUrlError('   ')).toBe('No es poden desar fotos buides');
    });

    it('rejects over-long URLs', () => {
      const prefix = 'https://cdn.test/';
      const tooLong = prefix + 'a'.repeat(MAX_WEDDING_PHOTO_URL_LENGTH - prefix.length + 1);
      expect(photoUrlError(tooLong)).toBe(`Màxim ${MAX_WEDDING_PHOTO_URL_LENGTH} caràcters`);
    });

    it('rejects a non-http(s) URL', () => {
      expect(photoUrlError('ftp://cdn.test/a.jpg')).toBe('Ha de ser una URL http o https');
      expect(photoUrlError('not-a-url')).toBe('Ha de ser una URL http o https');
    });
  });

  describe('weddingPhotoRules', () => {
    it('accepts up to five valid photos, duplicates included', async () => {
      const photos = Array.from({ length: MAX_WEDDING_PHOTOS }, () => 'https://cdn.test/a.jpg');
      await expect(validator(photos)).resolves.toBeUndefined();
    });

    it('rejects more than five photos', async () => {
      const photos = Array.from({ length: MAX_WEDDING_PHOTOS + 1 }, (_, i) => `https://cdn.test/${i}.jpg`);
      await expect(validator(photos)).rejects.toThrow(`Màxim ${MAX_WEDDING_PHOTOS} fotos`);
    });

    it('names the position of the first invalid photo', async () => {
      await expect(validator(['https://cdn.test/ok.jpg', 'not-a-url'])).rejects.toThrow(
        'Foto 2: Ha de ser una URL http o https',
      );
    });
  });
});
