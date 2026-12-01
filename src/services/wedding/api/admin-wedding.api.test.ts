import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPostForm: vi.fn(),
  apiPut: vi.fn(),
}));

vi.mock('../../api.client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api.client')>();
  return { ...actual, ...mocks };
});

const { createAdminWedding, updateWeddingSettings } = await import('./admin-wedding.api');

const FEATURES = { transportToHotel: false, songRequests: true, allergens: false };
const CONTENT = { introductionText: '<p>Hola</p>' };
const PHOTOS = ['https://cdn.test/b.jpg', 'https://cdn.test/a.jpg'];

describe('admin wedding API — photo list', () => {
  beforeEach(() => {
    mocks.apiGet.mockReset();
    mocks.apiPostForm.mockReset();
    mocks.apiPut.mockReset();
  });

  it('carries the ordered photos inside the wedding JSON when creating', async () => {
    mocks.apiPostForm.mockResolvedValue({});
    const guestFile = new File(['xlsx'], 'guests.xlsx');

    await createAdminWedding(
      { title: 'Carla & Joel', slug: 'carla-joel', eventDate: '2026-09-15', closingDate: null, codeLength: 6 },
      guestFile,
      { features: FEATURES, content: CONTENT, photos: PHOTOS },
    );

    expect(mocks.apiPostForm).toHaveBeenCalledTimes(1);
    const [path, form] = mocks.apiPostForm.mock.calls[0] as [string, FormData];
    expect(path).toBe('/api/weddings');
    expect(JSON.parse(String(form.get('wedding')))).toEqual({
      title: 'Carla & Joel',
      slug: 'carla-joel',
      eventDate: '2026-09-15',
      closingDate: null,
      codeLength: 6,
      content: CONTENT,
      photos: PHOTOS,
    });
    expect(JSON.parse(String(form.get('features')))).toEqual(FEATURES);
    expect(form.get('guestFile')).toBe(guestFile);
  });

  it('always sends the photo array on create, empty when nothing was defined', async () => {
    mocks.apiPostForm.mockResolvedValue({});

    await createAdminWedding({ title: 'T', slug: 't' });

    const [, form] = mocks.apiPostForm.mock.calls[0] as [string, FormData];
    expect(JSON.parse(String(form.get('wedding')))).toMatchObject({ photos: [] });
  });

  it('sends the full photo list when updating the settings', async () => {
    mocks.apiPut.mockResolvedValue({ id: 7 });

    await updateWeddingSettings(7, { features: FEATURES, content: CONTENT, photos: PHOTOS });

    expect(mocks.apiPut).toHaveBeenCalledWith('/api/weddings/7/settings', {
      features: FEATURES,
      content: CONTENT,
      photos: PHOTOS,
    });
  });

  it('clears the stored photos with an empty array', async () => {
    mocks.apiPut.mockResolvedValue({ id: 7 });

    await updateWeddingSettings(7, { features: FEATURES, content: CONTENT, photos: [] });

    expect(mocks.apiPut).toHaveBeenCalledWith('/api/weddings/7/settings', {
      features: FEATURES,
      content: CONTENT,
      photos: [],
    });
  });
});
