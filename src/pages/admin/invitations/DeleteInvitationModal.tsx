import { FC, useEffect, useState } from 'react';
import { Alert, Input, Modal, Typography } from 'antd';
import type { ManagerInvitation } from '../../../model/wedding.types';
import { deleteCodeMatches, deletionWarning } from './invitations.utils';

const { Paragraph, Text } = Typography;

export interface DeleteInvitationModalProps {
  open: boolean;
  invitation: ManagerInvitation | null;
  deleting: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Double confirmation: a Popconfirm starts it and this modal finishes it. The typed code is the
 * deliberate friction; the API still enforces the authorization and the soft delete.
 */
export const DeleteInvitationModal: FC<DeleteInvitationModalProps> = ({
  open,
  invitation,
  deleting,
  error,
  onConfirm,
  onClose,
}) => {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open, invitation]);

  const canDelete = invitation !== null && deleteCodeMatches(typed, invitation.inviteCode);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Eliminar la invitació"
      okText="Eliminar"
      cancelText="Cancel·la"
      okButtonProps={{ danger: true, disabled: !canDelete }}
      confirmLoading={deleting}
      onOk={onConfirm}
      destroyOnClose
    >
      {invitation && (
        <>
          <Paragraph>{deletionWarning(invitation)}</Paragraph>
          <Alert type="error" showIcon message="Aquesta acció no es pot desfer." />
          <Paragraph style={{ marginTop: 16, marginBottom: 8 }}>
            Escriu el codi <Text code>{invitation.inviteCode}</Text> per confirmar l'eliminació.
          </Paragraph>
          <Input
            aria-label="Codi de la invitació"
            placeholder={invitation.inviteCode}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            disabled={deleting}
          />
        </>
      )}

      {error && <Alert style={{ marginTop: 16 }} type="warning" showIcon message={error} />}
    </Modal>
  );
};
