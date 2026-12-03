import { FC, useEffect, useState } from 'react';
import { App, Button, Drawer, Form, Input, Modal, Popconfirm, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import type { ManagerInvitation, ManagerInvitationGuest } from '../../../model/wedding.types';
import { Icons, IconButton } from '@ui/icons';
import { useIsMobile } from '@ui/hooks/useIsMobile';
import { useApiError } from '../useApiError';
import { canRemoveGuest, isGuestAnswered, INVITATION_LIMITS } from './invitations.utils';

const { Text } = Typography;

export interface InvitationGuestsDrawerProps {
  open: boolean;
  invitation: ManagerInvitation | null;
  onAdd: (name: string) => Promise<void>;
  onRename: (guest: ManagerInvitationGuest, name: string) => Promise<void>;
  onDelete: (guest: ManagerInvitationGuest) => Promise<void>;
  onClose: () => void;
}

const attendanceLabel = (attending: boolean | null) => {
  if (attending === true) return <Text>Sí</Text>;
  if (attending === false) return <Text>No</Text>;
  return <Text type="secondary">Pendent</Text>;
};

/**
 * Manager-created guests are predefined guests: the studio adds the people it forgot, and the
 * RSVP page never offers them as removable additions. Only the name is editable here — the
 * answer, the transport and the allergens belong to the guest.
 */
export const InvitationGuestsDrawer: FC<InvitationGuestsDrawerProps> = ({
  open,
  invitation,
  onAdd,
  onRename,
  onDelete,
  onClose,
}) => {
  const onError = useApiError();
  const { message } = App.useApp();
  const isMobile = useIsMobile();
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<ManagerInvitationGuest | null>(null);
  const [renameName, setRenameName] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setNewName('');
    setRenaming(null);
    setRenameName('');
  }, [open, invitation?.id]);

  const submitAdd = async () => {
    const name = newName.trim();
    if (!name) {
      message.warning('Escriu un nom.');
      return;
    }
    setAdding(true);
    try {
      await onAdd(name);
      setNewName('');
      message.success('Convidat afegit');
    } catch (err) {
      onError(err, "No s'ha pogut afegir el convidat. Torna-ho a provar.");
    } finally {
      setAdding(false);
    }
  };

  const submitRename = async () => {
    if (!renaming) return;
    const name = renameName.trim();
    if (!name) {
      message.warning('Escriu un nom.');
      return;
    }
    setSavingRename(true);
    try {
      await onRename(renaming, name);
      setRenaming(null);
      message.success('Nom actualitzat');
    } catch (err) {
      onError(err, "No s'ha pogut desar el nom. Torna-ho a provar.");
    } finally {
      setSavingRename(false);
    }
  };

  const remove = async (guest: ManagerInvitationGuest) => {
    setRemovingId(guest.id);
    try {
      await onDelete(guest);
      message.success('Convidat eliminat');
    } catch (err) {
      onError(err, "No s'ha pogut eliminar el convidat. Torna-ho a provar.");
    } finally {
      setRemovingId(null);
    }
  };

  const removable = invitation !== null && canRemoveGuest(invitation);

  const columns: TableColumnsType<ManagerInvitationGuest> = [
    {
      title: 'Nom',
      dataIndex: 'name',
      render: (name: string, guest) => (
        <Space size={6} wrap>
          <span>{name}</span>
          {guest.isPredefined && <Tag>Predefinit</Tag>}
        </Space>
      ),
    },
    {
      title: 'Resposta',
      dataIndex: 'attending',
      width: 110,
      render: (attending: boolean | null) => attendanceLabel(attending),
    },
    {
      title: 'Accions',
      key: 'actions',
      width: 96,
      render: (_, guest) => (
        <Space size={0}>
          <IconButton
            icon="edit"
            label={`Canviar el nom de ${guest.name}`}
            onClick={() => {
              setRenaming(guest);
              setRenameName(guest.name);
            }}
          />
          <Tooltip title={removable ? undefined : 'Una invitació ha de tenir com a mínim un convidat.'}>
            <Popconfirm
              title={`Eliminar el convidat ${guest.name}?`}
              description="Aquesta acció no es pot desfer."
              okText="Eliminar"
              cancelText="Cancel·la"
              okButtonProps={{ danger: true }}
              onConfirm={() => remove(guest)}
              disabled={!removable}
            >
              <Button
                type="text"
                danger
                icon={<Icons.remove />}
                aria-label={`Eliminar ${guest.name}`}
                loading={removingId === guest.id}
                disabled={!removable}
              />
            </Popconfirm>
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <Drawer
      width={isMobile ? '100%' : 520}
      open={open}
      onClose={onClose}
      title={invitation ? `Convidats · ${invitation.label}` : 'Convidats'}
    >
      {invitation && (
        <>
          <Text type="secondary">Codi d'invitació: </Text>
          <Text code>{invitation.inviteCode}</Text>

          <Space.Compact style={{ width: '100%', marginTop: 16, marginBottom: 16 }}>
            <Input
              aria-label="Nom del nou convidat"
              placeholder="Nom del convidat"
              value={newName}
              maxLength={INVITATION_LIMITS.guestName}
              onChange={(event) => setNewName(event.target.value)}
              onPressEnter={submitAdd}
              disabled={adding}
            />
            <Button type="primary" icon={<Icons.create />} loading={adding} onClick={submitAdd}>
              Afegir convidat
            </Button>
          </Space.Compact>

          <Table<ManagerInvitationGuest>
            size="small"
            rowKey="id"
            columns={columns}
            dataSource={invitation.guests}
            pagination={false}
            locale={{ emptyText: 'Aquesta invitació no té convidats.' }}
          />
        </>
      )}

      <Modal
        open={renaming !== null}
        onCancel={() => setRenaming(null)}
        title={renaming ? `Canviar el nom de ${renaming.name}` : 'Canviar el nom'}
        okText="Desar"
        cancelText="Cancel·la"
        confirmLoading={savingRename}
        onOk={submitRename}
        destroyOnClose
      >
        {renaming && isGuestAnswered(renaming) && (
          <Text type="warning" style={{ display: 'block', marginBottom: 12 }}>
            Aquest convidat ja ha respost. El canvi de nom no modifica la seva resposta.
          </Text>
        )}
        <Form layout="vertical">
          <Form.Item label="Nom">
            <Input
              aria-label="Nou nom del convidat"
              value={renameName}
              maxLength={INVITATION_LIMITS.guestName}
              onChange={(event) => setRenameName(event.target.value)}
              onPressEnter={submitRename}
              disabled={savingRename}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Drawer>
  );
};
