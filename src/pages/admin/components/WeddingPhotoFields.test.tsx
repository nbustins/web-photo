import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App, Button, Form } from 'antd';
import { describe, expect, it, vi } from 'vitest';
import { WeddingPhotoFields } from './WeddingPhotoFields';

const renderFields = (initialPhotos?: string[]) => {
  const onFinish = vi.fn();
  render(
    <App>
      <Form initialValues={{ photos: initialPhotos }} onFinish={onFinish}>
        <WeddingPhotoFields />
        <Button htmlType="submit">Desa</Button>
      </Form>
    </App>,
  );
  return onFinish;
};

const photoInputs = () => screen.getAllByLabelText(/URL de la foto/);

describe('WeddingPhotoFields', () => {
  it('hydrates the stored photos and submits them in the same order', async () => {
    const user = userEvent.setup();
    const onFinish = renderFields(['https://cdn.test/b.jpg', 'https://cdn.test/a.jpg']);

    expect(photoInputs().map(input => (input as HTMLInputElement).value)).toEqual([
      'https://cdn.test/b.jpg',
      'https://cdn.test/a.jpg',
    ]);

    await user.click(screen.getByRole('button', { name: 'Desa' }));

    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith({
        photos: ['https://cdn.test/b.jpg', 'https://cdn.test/a.jpg'],
      }),
    );
  });

  it('sends an empty list when every photo is removed', async () => {
    const user = userEvent.setup();
    const onFinish = renderFields(['https://cdn.test/1.jpg']);

    await user.click(screen.getByRole('button', { name: 'Elimina la foto' }));
    await user.click(screen.getByRole('button', { name: 'Desa' }));

    await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ photos: [] }));
  });

  it('blocks a non-http(s) URL before submitting', async () => {
    const user = userEvent.setup();
    const onFinish = renderFields(['https://cdn.test/1.jpg']);

    const input = photoInputs()[0];
    await user.clear(input);
    await user.type(input, 'not-a-url');
    await user.click(screen.getByRole('button', { name: 'Desa' }));

    expect(await screen.findByText(/Foto 1: Ha de ser una URL http o https/)).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('blocks a blank row before submitting', async () => {
    const user = userEvent.setup();
    const onFinish = renderFields(['']);

    await user.click(screen.getByRole('button', { name: 'Desa' }));

    expect(await screen.findByText(/No es poden desar fotos buides/)).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('blocks a list over the API limit', async () => {
    const user = userEvent.setup();
    const onFinish = renderFields(Array.from({ length: 6 }, (_, i) => `https://cdn.test/${i}.jpg`));

    await user.click(screen.getByRole('button', { name: 'Desa' }));

    expect(await screen.findByText('Màxim 5 fotos')).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
  });
});
