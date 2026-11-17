import { FC, useEffect, useState } from 'react';
import { DownloadOutlined } from '@ant-design/icons';
import { Alert, App, Button, Spin } from 'antd';
import {
  buildWeddingUrl,
  downloadBlob,
  generateInvitationQrSvg,
  weddingQrFileName,
} from '../../weddings/WeddingManager/invitationQr.utils';
import styles from './WeddingQrCard.module.css';

interface WeddingQrCardProps {
  weddingSlug: string;
}

/** One QR for the whole wedding: no invitation code, guests type their own after scanning. */
export const WeddingQrCard: FC<WeddingQrCardProps> = ({ weddingSlug }) => {
  const { message } = App.useApp();
  const [qrSvg, setQrSvg] = useState('');
  const [qrError, setQrError] = useState(false);
  const weddingUrl = buildWeddingUrl(weddingSlug);

  useEffect(() => {
    let active = true;
    setQrSvg('');
    setQrError(false);
    generateInvitationQrSvg(weddingUrl)
      .then(svg => { if (active) setQrSvg(svg); })
      .catch(() => { if (active) setQrError(true); });

    return () => { active = false; };
  }, [weddingUrl]);

  const downloadQr = () => {
    if (!qrSvg) return;
    downloadBlob(
      new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' }),
      weddingQrFileName(weddingSlug),
    );
    message.success('Codi QR descarregat');
  };

  return (
    <section className={styles.card}>
      <h3 className={styles.label}>Codi QR del casament</h3>
      <p className={styles.help}>
        Un únic codi QR per a tots els convidats: en escanejar-lo arriben a la pàgina del casament
        i hi introdueixen el seu codi d&apos;invitació.
      </p>
      {qrError ? (
        <Alert type="error" showIcon message="No s'ha pogut generar el codi QR" />
      ) : qrSvg ? (
        <>
          <img
            className={styles.qrCode}
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`}
            alt="Codi QR del casament"
          />
          <p className={styles.url}>{weddingUrl}</p>
        </>
      ) : <Spin size="small" />}
      <Button icon={<DownloadOutlined />} disabled={!qrSvg} onClick={downloadQr}>
        Descarregar QR
      </Button>
    </section>
  );
};
