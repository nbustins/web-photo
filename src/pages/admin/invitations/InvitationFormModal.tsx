import { FC, useEffect } from 'react';
import { Alert, Form, Input, Modal, Typography } from 'antd';
import type { ManagerInvitation } from '../../../model/wedding.types';
import { INVITATION_LIMITS, type InvitationFormValues } from './invitations.utils';

const { Text } = Typography;

export interface InvitationFormModalProps {
  open: boolean;
  /** `null` creates a new invitation; an invitation edits it. */
  invitation: ManagerInvitation | null;
  saving: boolean;
  error: string | null;
  onSubmit: (values: InvitationFormValues) => void;
  onClose: () => void;
}

export const InvitationFormModal: FC<InvitationFormModalProps> = ({
  open,
  invitation,
  saving,
  error,
  onSubmit,
  onClose,
}) => {
  const [form] = Form.useForm<InvitationFormValues>();
  const editing = invitation !== null;

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      label: invitation?.label ?? '',
      email: invitation?.email ?? '',
      notes: invitation?.notes ?? '',
    });
  }, [open, invitation, form]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      okText={editing ? 'Desar' : 'Crear invitació'}
      cancelText="Cancel·la"
      confirmLoading={saving}
      onOk={() => form.submit()}
      title={editing ? `Editar invitació · ${invitation.label}` : 'Nova invitació'}
      destroyOnClose
    >
      <Form form={form} layout="vertical" onFinish={onSubmit} disabled={saving} preserve={false}>
        <Form.Item
          name="label"
          label="Etiqueta"
          rules={[
            { required: true, whitespace: true, message: 'Camp obligatori' },
            { max: INVITATION_LIMITS.label, message: `Màxim ${INVITATION_LIMITS.label} caràcters` },
          ]}
        >
          <Input placeholder="Família Garcia" autoComplete="off" />
        </Form.Item>

        <Form.Item
          name="email"
          label="Correu electrònic"
          rules={[
            { type: 'email', message: 'Introdueix un correu vàlid' },
            { max: INVITATION_LIMITS.email, message: `Màxim ${INVITATION_LIMITS.email} caràcters` },
          ]}
        >
          <Input placeholder="garcia@example.com" autoComplete="off" />
        </Form.Item>

        <Form.Item
          name="notes"
          label="Notes"
          rules={[{ max: INVITATION_LIMITS.notes, message: `Màxim ${INVITATION_LIMITS.notes} caràcters` }]}
        >
          <Input.TextArea rows={3} />
        </Form.Item>

        {editing && (
          <>
            <Form.Item label="Codi d'invitació">
              <Text code>{invitation.inviteCode}</Text>
              <Text type="secondary"> El codi es genera en crear la invitació i no es pot canviar.</Text>
            </Form.Item>
            <Form.Item
              label="Convidats addicionals permesos"
              extra="El calcula el servidor a partir dels convidats."
            >
              <Text>{invitation.maxAddedGuests}</Text>
            </Form.Item>
          </>
        )}

        {error && (
          <Form.Item>
            <Alert type="warning" showIcon message={error} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};
