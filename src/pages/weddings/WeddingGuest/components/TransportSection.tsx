import { FC } from 'react';
import { Form, Switch, Typography } from 'antd';
import type { GuestFormValue } from '../WeddingGuestPage.types';
import { GuestRichHtml } from './GuestRichHtml';
import styles from './GuestSections.module.css';

const { Text } = Typography;

interface TransportSectionProps {
  guests: GuestFormValue[];
  prompt?: string | null;
}

export const TransportSection: FC<TransportSectionProps> = ({ guests, prompt }) => {
  const attending = guests.map((g, index) => ({ g, index })).filter(({ g }) => g.attending);

  return (
    <section className={styles.section}>
      <p className={styles.label}>Transport a l'hotel</p>
      <GuestRichHtml html={prompt?.trim() ? prompt : 'Hi haurà un autobús de la celebració a l’hotel en acabar la festa.'} />
      {attending.length === 0 ? (
        <p className={styles.muted}>Marca primer qui assistirà per indicar el transport.</p>
      ) : (
        attending.map(({ g, index }) => (
          <div key={g.id} className={styles.guestRow}>
            <Text className={styles.guestName}>{g.name}</Text>
            <Form.Item name={['guests', index, 'usesTransportToHotel']} valuePropName="checked" noStyle>
              <Switch checkedChildren="Sí" unCheckedChildren="No" aria-label={`Transport a l'hotel per a ${g.name}`} />
            </Form.Item>
          </div>
        ))
      )}
    </section>
  );
};
