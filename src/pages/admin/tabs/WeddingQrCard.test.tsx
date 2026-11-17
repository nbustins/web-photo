import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WeddingQrCard } from './WeddingQrCard';

const mocks = vi.hoisted(() => ({
  buildWeddingUrl: vi.fn(),
  generateInvitationQrSvg: vi.fn(),
  downloadBlob: vi.fn(),
  weddingQrFileName: vi.fn(),
}));

vi.mock('../../weddings/WeddingManager/invitationQr.utils', () => mocks);

describe('WeddingQrCard', () => {
  beforeEach(() => {
    mocks.buildWeddingUrl.mockReturnValue('https://photos.example/web-photo/#/weddings/carla-joel');
    mocks.generateInvitationQrSvg.mockResolvedValue('<svg>qr</svg>');
    mocks.weddingQrFileName.mockReturnValue('carla-joel-qr.svg');
  });

  it('renders one wedding-wide QR without an invitation code and downloads that SVG', async () => {
    const user = userEvent.setup();
    render(
      <App>
        <WeddingQrCard weddingSlug="carla-joel" />
      </App>,
    );

    const qr = await screen.findByRole('img', { name: /Codi QR del casament/ });
    expect(mocks.buildWeddingUrl).toHaveBeenCalledWith('carla-joel');
    expect(mocks.generateInvitationQrSvg).toHaveBeenCalledWith(
      'https://photos.example/web-photo/#/weddings/carla-joel',
    );
    expect(qr).toHaveAttribute('src', expect.stringContaining(encodeURIComponent('<svg>qr</svg>')));

    await user.click(screen.getByRole('button', { name: /Descarregar QR/ }));

    expect(mocks.downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'carla-joel-qr.svg');
  });

  it('shows an error instead of a QR when generation fails', async () => {
    mocks.generateInvitationQrSvg.mockRejectedValue(new Error('nope'));
    render(
      <App>
        <WeddingQrCard weddingSlug="carla-joel" />
      </App>,
    );

    expect(await screen.findByText(/No s'ha pogut generar el codi QR/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Codi QR del casament/ })).not.toBeInTheDocument();
  });
});
