import { render, screen } from '@testing-library/react';
import { Form } from 'antd';
import { describe, expect, it } from 'vitest';
import { GuestFormFields } from './GuestFormFields';
import type { Invitation } from '../../../../model/wedding.types';
import type { InvitationFormValues } from '../WeddingGuestPage.types';

const invitation = (allergens: boolean): Invitation => ({
  id: 1,
  label: 'Garcia',
  inviteCode: 'GARCIA01',
  maxAddedGuests: 0,
  weddingTitle: 'Carla & Joel',
  eventDate: null,
  notes: null,
  slug: 'carla-joel',
  guests: [{ id: 1, name: 'Alex Garcia', isPredefined: true, attending: null }],
  features: { transportToHotel: false, songRequests: false, allergens },
  content: {},
});

const Harness = ({ allergens }: { allergens: boolean }) => {
  const [form] = Form.useForm<InvitationFormValues>();
  return (
    <Form
      form={form}
      initialValues={{ guests: [{ id: 1, name: 'Alex Garcia', attending: false }] }}
    >
      <GuestFormFields invitation={invitation(allergens)} form={form} />
    </Form>
  );
};

describe('GuestFormFields notes field', () => {
  it('keeps allergens out of the notes label when the feature is off', () => {
    render(<Harness allergens={false} />);

    expect(screen.getByLabelText('Observacions')).toBeInTheDocument();
    expect(screen.queryByText(/menú especial/)).not.toBeInTheDocument();
  });
});
