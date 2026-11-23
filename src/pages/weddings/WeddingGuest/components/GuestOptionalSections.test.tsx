import { render, screen } from '@testing-library/react';
import { Form } from 'antd';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { AllergensSection } from './AllergensSection';
import { TransportSection } from './TransportSection';
import type { GuestFormValue } from '../WeddingGuestPage.types';

const guests: GuestFormValue[] = [
  { id: 1, name: 'Núria Soler', attending: false, usesTransportToHotel: false, allergens: [] },
  { id: 2, name: 'Marc Soler', attending: true, usesTransportToHotel: false, allergens: [] },
];

const renderInForm = (ui: ReactNode) => render(<Form initialValues={{ guests }}>{ui}</Form>);

describe('guest optional sections', () => {
  it('keeps the allergens section visible and explains the attendance prerequisite', () => {
    const nobodyAttends = [{ ...guests[0] }];
    render(
      <Form initialValues={{ guests: nobodyAttends }}>
        <AllergensSection guests={nobodyAttends} />
      </Form>,
    );

    expect(screen.getByText('Al·lèrgies i intoleràncies')).toBeInTheDocument();
    expect(screen.getByText(/Marca primer qui assistirà/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Afegir al·lèrgia/)).not.toBeInTheDocument();
  });

  it('shows an allergen editor only for guests who attend', () => {
    renderInForm(<AllergensSection guests={guests} />);

    expect(screen.getByLabelText('Afegir al·lèrgia per a Marc Soler')).toBeInTheDocument();
    expect(screen.queryByLabelText('Afegir al·lèrgia per a Núria Soler')).not.toBeInTheDocument();
    expect(screen.queryByText(/Marca primer qui assistirà/)).not.toBeInTheDocument();
  });

  it('keeps the transport section visible and explains the attendance prerequisite', () => {
    const nobodyAttends = [{ ...guests[0] }];
    render(
      <Form initialValues={{ guests: nobodyAttends }}>
        <TransportSection guests={nobodyAttends} prompt={null} />
      </Form>,
    );

    expect(screen.getByText("Transport a l'hotel")).toBeInTheDocument();
    expect(screen.getByText(/Marca primer qui assistirà/)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('shows a transport switch only for guests who attend', () => {
    renderInForm(<TransportSection guests={guests} prompt={null} />);

    expect(
      screen.getByRole('switch', { name: "Transport a l'hotel per a Marc Soler" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('switch', { name: "Transport a l'hotel per a Núria Soler" }),
    ).not.toBeInTheDocument();
  });
});
