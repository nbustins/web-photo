import { FC, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Drawer, Empty, Popconfirm, Space, Spin, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import type { ManagerInvitation, ManagerInvitationGuest } from '../../../model/wedding.types';
import { Icons, IconButton } from '@ui/icons';
import { useIsMobile } from '@ui/hooks/useIsMobile';
import { useApiError } from '../useApiError';
import {
  addManagerGuest,
  createManagerInvitation,
  deleteManagerGuest,
  deleteManagerInvitation,
  fetchManagerInvitations,
  renameManagerGuest,
  updateManagerInvitation,
} from '../../../services/wedding/api/manager-invitations.api';
import { DeleteInvitationModal } from './DeleteInvitationModal';
import { InvitationFormModal } from './InvitationFormModal';
import { InvitationGuestsDrawer } from './InvitationGuestsDrawer';
import {
  answeredCount,
  guestNames,
  sortInvitations,
  toInvitationPayload,
  type InvitationFormValues,
} from './invitations.utils';
import styles from './WeddingInvitationsDrawer.module.css';

const { Text } = Typography;

export interface WeddingInvitationsTarget {
  id: number;
  slug: string;
  title: string;
}

export interface WeddingInvitationsDrawerProps {
  open: boolean;
  wedding: WeddingInvitationsTarget | null;
  onClose: () => void;
}

/**
 * Admin-only management of one wedding's invitations. Every mutation is AdminOnly on the API;
 * the panel is behind the admin session, so the wedding manager (couple) never reaches it.
 */
export const WeddingInvitationsDrawer: FC<WeddingInvitationsDrawerProps> = ({ open, wedding, onClose }) => {
  const onError = useApiError();
  const { message } = App.useApp();
  const isMobile = useIsMobile();
  const [invitations, setInvitations] = useState<ManagerInvitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingInvitation, setEditingInvitation] = useState<ManagerInvitation | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ManagerInvitation | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [guestsInvitationId, setGuestsInvitationId] = useState<number | null>(null);

  const weddingId = wedding?.id;
  const requestedWeddingId = useRef<number | undefined>(weddingId);

  const load = useCallback(
    async (id: number, { silent = false }: { silent?: boolean } = {}) => {
      if (!silent) {
        setInvitations([]);
        setLoading(true);
      }
      setLoadFailed(false);
      try {
        const list = await fetchManagerInvitations(id);
        if (requestedWeddingId.current === id) setInvitations(list);
      } catch (err) {
        if (requestedWeddingId.current !== id) return;
        setLoadFailed(true);
        onError(err, "No s'han pogut carregar les invitacions.");
      } finally {
        if (requestedWeddingId.current === id && !silent) setLoading(false);
      }
    },
    [onError],
  );

  useEffect(() => {
    requestedWeddingId.current = open ? weddingId : undefined;
    if (!open || weddingId === undefined) return;
    setFormOpen(false);
    setEditingInvitation(null);
    setFormError(null);
    setDeleting(null);
    setDeleteError(null);
    setGuestsInvitationId(null);
    load(weddingId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, weddingId]);

  const guestsInvitation = invitations.find(invitation => invitation.id === guestsInvitationId) ?? null;

  const replaceInvitation = (updated: ManagerInvitation) => {
    setInvitations(list => list.map(invitation => (invitation.id === updated.id ? updated : invitation)));
  };

  const openCreate = () => {
    setEditingInvitation(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (invitation: ManagerInvitation) => {
    setEditingInvitation(invitation);
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingInvitation(null);
    setFormError(null);
  };

  const submitForm = async (values: InvitationFormValues) => {
    if (weddingId === undefined) return;
    const payload = toInvitationPayload(values);
    setSavingForm(true);
    setFormError(null);
    try {
      if (editingInvitation) {
        replaceInvitation(await updateManagerInvitation(weddingId, editingInvitation.id, payload));
        message.success('Invitació actualitzada');
      } else {
        await createManagerInvitation(weddingId, payload);
        message.success('Invitació creada');
      }
      closeForm();
      await load(weddingId, { silent: true });
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : "No s'ha pogut desar la invitació. Torna-ho a provar.",
      );
      onError(err);
    } finally {
      setSavingForm(false);
    }
  };

  const confirmDelete = async () => {
    if (weddingId === undefined || !deleting) return;
    setDeletingBusy(true);
    setDeleteError(null);
    try {
      await deleteManagerInvitation(weddingId, deleting.id);
      setDeleting(null);
      setGuestsInvitationId(current => (current === deleting.id ? null : current));
      message.success('Invitació eliminada');
      await load(weddingId, { silent: true });
    } catch (err) {
      setDeleteError(err instanceof Error && err.message ? err.message : "No s'ha pogut eliminar la invitació.");
      onError(err);
    } finally {
      setDeletingBusy(false);
    }
  };

  const addGuest = async (name: string) => {
    if (weddingId === undefined || !guestsInvitation) return;
    const guest = await addManagerGuest(weddingId, guestsInvitation.id, name);
    replaceInvitation({ ...guestsInvitation, guests: [...guestsInvitation.guests, guest] });
  };

  const renameGuest = async (guest: ManagerInvitationGuest, name: string) => {
    if (weddingId === undefined || !guestsInvitation) return;
    const renamed = await renameManagerGuest(weddingId, guestsInvitation.id, guest.id, name);
    replaceInvitation({
      ...guestsInvitation,
      guests: guestsInvitation.guests.map(row => (row.id === renamed.id ? renamed : row)),
    });
  };

  const removeGuest = async (guest: ManagerInvitationGuest) => {
    if (weddingId === undefined || !guestsInvitation) return;
    await deleteManagerGuest(weddingId, guestsInvitation.id, guest.id);
    replaceInvitation({
      ...guestsInvitation,
      guests: guestsInvitation.guests.filter(row => row.id !== guest.id),
    });
  };

  const rows = sortInvitations(invitations);

  const actions = (invitation: ManagerInvitation) => (
    <Space size={0}>
      <IconButton
        icon="guests"
        label={`Convidats de ${invitation.label}`}
        onClick={() => setGuestsInvitationId(invitation.id)}
      />
      <IconButton
        icon="edit"
        label={`Editar la invitació ${invitation.label}`}
        onClick={() => openEdit(invitation)}
      />
      <Popconfirm
        title={`Eliminar la invitació ${invitation.label}?`}
        description="Després hauràs d'escriure el codi per confirmar-ho."
        okText="Continuar"
        cancelText="Cancel·la"
        okButtonProps={{ danger: true }}
        onConfirm={() => {
          setDeleteError(null);
          setDeleting(invitation);
        }}
      >
        <Button type="text" danger icon={<Icons.remove />} aria-label={`Eliminar la invitació ${invitation.label}`} />
      </Popconfirm>
    </Space>
  );

  const columns: TableColumnsType<ManagerInvitation> = [
    {
      title: 'Invitació',
      dataIndex: 'label',
      render: (label: string, invitation) => (
        <Space direction="vertical" size={0}>
          <span>{label}</span>
          {invitation.notes && <Text type="secondary" ellipsis>{invitation.notes}</Text>}
        </Space>
      ),
    },
    {
      title: 'Correu',
      dataIndex: 'email',
      width: 220,
      render: (email: string | null) => email ?? <Text type="secondary">—</Text>,
    },
    {
      title: 'Codi',
      dataIndex: 'inviteCode',
      width: 120,
      render: (code: string) => <Text code>{code}</Text>,
    },
    {
      title: 'Convidats',
      key: 'guests',
      width: 260,
      ellipsis: true,
      render: (_, invitation) => guestNames(invitation) || 'Sense convidats',
    },
    {
      title: 'Respostes',
      key: 'answers',
      width: 120,
      render: (_, invitation) => `${answeredCount(invitation)}/${invitation.guests.length}`,
    },
    { title: 'Accions', key: 'actions', width: 132, render: (_, invitation) => actions(invitation) },
  ];

  return (
    <Drawer
      width={isMobile ? '100%' : 1200}
      open={open}
      onClose={onClose}
      title={wedding ? `Invitacions · ${wedding.title}` : 'Invitacions'}
      extra={
        <Button type="primary" icon={<Icons.create />} onClick={openCreate}>
          Nova invitació
        </Button>
      }
    >
      {loadFailed ? (
        <Alert
          type="error"
          showIcon
          message="No s'han pogut carregar les invitacions."
          action={
            <Button size="small" onClick={() => weddingId && load(weddingId)}>
              Torna-ho a provar
            </Button>
          }
        />
      ) : (
        <Spin spinning={loading}>
          {rows.length === 0 && !loading ? (
            <Empty className={styles.empty} description="Aquest casament encara no té invitacions." />
          ) : isMobile ? (
            <div className={styles.cards}>
              {rows.map(invitation => (
                <div key={invitation.id} className={styles.card}>
                  <div className={styles.cardHead}>
                    <strong>{invitation.label}</strong>
                    <Text code>{invitation.inviteCode}</Text>
                  </div>
                  <div className={styles.muted}>{invitation.email ?? 'Sense correu'}</div>
                  <div className={styles.muted}>{guestNames(invitation) || 'Sense convidats'}</div>
                  <div className={styles.muted}>
                    {invitation.guests.length} convidats · {answeredCount(invitation)}/{invitation.guests.length} respostes
                  </div>
                  <div className={styles.cardActions}>{actions(invitation)}</div>
                </div>
              ))}
            </div>
          ) : (
            <Table<ManagerInvitation>
              size="small"
              rowKey="id"
              columns={columns}
              dataSource={rows}
              pagination={false}
            />
          )}
        </Spin>
      )}

      <InvitationFormModal
        open={formOpen}
        invitation={editingInvitation}
        saving={savingForm}
        error={formError}
        onSubmit={submitForm}
        onClose={closeForm}
      />

      <DeleteInvitationModal
        open={deleting !== null}
        invitation={deleting}
        deleting={deletingBusy}
        error={deleteError}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />

      <InvitationGuestsDrawer
        open={guestsInvitation !== null}
        invitation={guestsInvitation}
        onAdd={addGuest}
        onRename={renameGuest}
        onDelete={removeGuest}
        onClose={() => setGuestsInvitationId(null)}
      />
    </Drawer>
  );
};
