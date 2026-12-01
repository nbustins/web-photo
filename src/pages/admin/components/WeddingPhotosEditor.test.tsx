import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { describe, expect, it } from 'vitest';
import { WeddingPhotosEditor } from './WeddingPhotosEditor';

const Harness = ({ initial = [] }: { initial?: string[] }) => {
  const [value, setValue] = useState<string[]>(initial);
  return <WeddingPhotosEditor value={value} onChange={setValue} />;
};

const renderEditor = (initial?: string[]) =>
  render(
    <App>
      <Harness initial={initial} />
    </App>,
  );

const photoInputs = () => screen.getAllByLabelText(/URL de la foto/);

describe('WeddingPhotosEditor', () => {
  it('renders one input per photo, in order, with the counter', () => {
    renderEditor(['https://cdn.test/b.jpg', 'https://cdn.test/a.jpg']);

    expect(photoInputs().map(input => (input as HTMLInputElement).value)).toEqual([
      'https://cdn.test/b.jpg',
      'https://cdn.test/a.jpg',
    ]);
    expect(screen.getByText('2/5')).toBeInTheDocument();
  });

  it('shows the empty state when the wedding has no photos', () => {
    renderEditor();
    expect(screen.getByText('Encara no hi ha cap foto.')).toBeInTheDocument();
  });

  it('appends an empty row when adding', async () => {
    const user = userEvent.setup();
    renderEditor(['https://cdn.test/1.jpg']);

    await user.click(screen.getByRole('button', { name: /Afegir foto/ }));

    expect(photoInputs().map(input => (input as HTMLInputElement).value)).toEqual([
      'https://cdn.test/1.jpg',
      '',
    ]);
  });

  it('removes the photo at its row', async () => {
    const user = userEvent.setup();
    renderEditor(['https://cdn.test/1.jpg', 'https://cdn.test/2.jpg']);

    await user.click(screen.getAllByRole('button', { name: 'Elimina la foto' })[0]);

    expect(photoInputs().map(input => (input as HTMLInputElement).value)).toEqual([
      'https://cdn.test/2.jpg',
    ]);
  });

  it('moves a photo down, changing the stored order', async () => {
    const user = userEvent.setup();
    renderEditor(['https://cdn.test/1.jpg', 'https://cdn.test/2.jpg']);

    await user.click(screen.getAllByRole('button', { name: 'Baixa' })[0]);

    expect(photoInputs().map(input => (input as HTMLInputElement).value)).toEqual([
      'https://cdn.test/2.jpg',
      'https://cdn.test/1.jpg',
    ]);
  });

  it('moves a photo up', async () => {
    const user = userEvent.setup();
    renderEditor(['https://cdn.test/1.jpg', 'https://cdn.test/2.jpg']);

    await user.click(screen.getAllByRole('button', { name: 'Puja' })[1]);

    expect(photoInputs().map(input => (input as HTMLInputElement).value)).toEqual([
      'https://cdn.test/2.jpg',
      'https://cdn.test/1.jpg',
    ]);
  });

  it('stops adding once the list reaches the API limit', () => {
    renderEditor(Array.from({ length: 5 }, (_, i) => `https://cdn.test/${i}.jpg`));

    expect(screen.getByRole('button', { name: /Afegir foto/ })).toBeDisabled();
  });
});
