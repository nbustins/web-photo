import { FC, useCallback, useEffect, useState } from 'react';
import {
  Alert, App, Button, DatePicker, Drawer, Empty, Form, Input, InputNumber, Segmented, Spin, Tag, Upload,
} from 'antd';
import type { UploadFile } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useIsMobile } from '@ui/hooks/useIsMobile';
import type { ConfirmationRow, WeddingContent, WeddingFeatures } from '../../../model/wedding.types';
import type { InvitationSummary } from '../../weddings/WeddingManager/WeddingManager.types';
import { buildSummary, computeStats } from '../../weddings/WeddingManager/manager.utils';
import {
  ManagerDesktopDashboard,
  ManagerInvitationDrawer,
  ManagerMobileDashboard,
} from '../../weddings/WeddingManager/components';
import {
  AdminWedding,
  createAdminWedding,
  fetchAdminWeddings,
  fetchWeddingSettings,
  updateWeddingSettings,
} from '../../../services/wedding/api/admin-wedding.api';
import { WeddingContentFields } from '../components/WeddingContentFields';
import { WeddingPhotoFields } from '../components/WeddingPhotoFields';
import { WeddingManagersDrawer } from '../managers/WeddingManagersDrawer';
import { WeddingInvitationsDrawer } from '../invitations/WeddingInvitationsDrawer';
import { WeddingQrArchiveButton } from './WeddingQrArchiveButton';
import { WeddingQrCard } from './WeddingQrCard';
import {
  EMPTY_FEATURES,
  toContentFormValues,
  toFeaturesFormValues,
  toWireContent,
} from '../components/weddingContentFields';
import { toPhotoFormValues, toWirePhotos } from '../components/weddingPhotoFields';
import { fetchConfirmations } from '../../../services/wedding/api/confirmations.api';
import { errorMessage } from '../../../services/error-messages';
import { PageHeader } from '@ui/PageHeader';
import { Icons } from '@ui/icons';
import { useApiError } from '../useApiError';
import {
  buildInvitationUrl,
  buildWeddingUrl,
  uniqueInvitationQrItems,
} from '../../weddings/WeddingManager/invitationQr.utils';
import styles from '../admin.module.css';

interface CreateWeddingFormValues {
  title: string;
  slug: string;
  eventDate?: Dayjs;
  closingDate?: Dayjs;
  codeLength?: number;
  guestFile: UploadFile[];
  features?: WeddingFeatures;
  content?: WeddingContent;
  photos?: string[];
}

interface WeddingSettingsFormValues {
  features?: WeddingFeatures;
  content?: WeddingContent;
  photos?: string[];
}

type WeddingFilter = 'all' | 'open' | 'closed';

const formatDate = (date: string | null) =>
  date ? new Date(date).toLocaleDateString('ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

/** Guests can still answer: no closing date, or one still ahead. */
const isOpen = (w: AdminWedding) => !w.closingDate || new Date(w.closingDate).getTime() > Date.now();
/** Undated weddings count as upcoming: they're still being set up. */
const isUpcoming = (w: AdminWedding) => !w.eventDate || w.eventDate.slice(0, 10) >= dayjs().format('YYYY-MM-DD');

export const WeddingsTab: FC = () => {
  const onError = useApiError();
  const isMobile = useIsMobile();
  const { message } = App.useApp();
  const [loading, setLoading] = useState(false);
  const [weddings, setWeddings] = useState<AdminWedding[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<WeddingFilter>('all');
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createForm] = Form.useForm<CreateWeddingFormValues>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsWedding, setSettingsWedding] = useState<AdminWedding | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsForm] = Form.useForm<WeddingSettingsFormValues>();
  const [selected, setSelected] = useState<AdminWedding | null>(null);
  const [rows, setRows] = useState<ConfirmationRow[]>([]);
  const [selectedFeatures, setSelectedFeatures] = useState<WeddingFeatures>(EMPTY_FEATURES);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [selectedSummary, setSelectedSummary] = useState<InvitationSummary | null>(null);
  const [managersWedding, setManagersWedding] = useState<AdminWedding | null>(null);
  const [invitationsWedding, setInvitationsWedding] = useState<AdminWedding | null>(null);
  const selectedSlug = selected?.slug;
  const invitationLink = useCallback(
    (inviteCode: string) => selectedSlug ? buildInvitationUrl(selectedSlug, inviteCode) : '',
    [selectedSlug],
  );

  const loadWeddings = () => {
    setLoading(true);
    fetchAdminWeddings()
      .then(list => setWeddings(list))
      .catch(onError)
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadWeddings(); }, []);

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateError(null);
    createForm.resetFields();
  };

  const submitCreate = async (values: CreateWeddingFormValues) => {
    setCreating(true);
    setCreateError(null);
    try {
      await createAdminWedding(
        {
          title: values.title,
          slug: values.slug,
          eventDate: values.eventDate?.format('YYYY-MM-DD') ?? null,
          closingDate: values.closingDate?.toISOString() ?? null,
          codeLength: values.codeLength ?? 6,
        },
        values.guestFile[0].originFileObj as File,
        {
          features: toFeaturesFormValues(values.features),
          content: toWireContent(values.content),
          photos: toWirePhotos(values.photos),
        },
      );
      message.success('Casament creat');
      closeCreate();
      loadWeddings();
    } catch (err) {
      setCreateError(errorMessage(err, "No s'ha pogut crear el casament. Torna-ho a provar."));
    } finally {
      setCreating(false);
    }
  };

  const openSettings = async (wedding: AdminWedding) => {
    setSettingsWedding(wedding);
    setSettingsOpen(true);
    setSettingsLoading(true);
    setSettingsError(null);
    settingsForm.resetFields();
    try {
      const settings = await fetchWeddingSettings(wedding.id);
      settingsForm.setFieldsValue({
        features: toFeaturesFormValues(settings.features),
        content: toContentFormValues(settings.content),
        photos: toPhotoFormValues(settings.photos),
      });
    } catch (err) {
      onError(err);
      setSettingsOpen(false);
    } finally {
      setSettingsLoading(false);
    }
  };

  const closeSettings = () => {
    setSettingsOpen(false);
    setSettingsWedding(null);
    setSettingsError(null);
    settingsForm.resetFields();
  };

  const submitSettings = async (values: WeddingSettingsFormValues) => {
    if (!settingsWedding) return;
    setSavingSettings(true);
    setSettingsError(null);
    try {
      const saved = await updateWeddingSettings(settingsWedding.id, {
        features: toFeaturesFormValues(values.features),
        content: toWireContent(values.content),
        // Full replace: the array is always sent, and an empty one clears every photo.
        photos: toWirePhotos(values.photos),
      });
      message.success('Configuració desada');
      // Keep the embedded table in sync when editing the wedding it is showing.
      if (selected?.id === saved.id) setSelectedFeatures(saved.features);
      closeSettings();
    } catch (err) {
      setSettingsError(errorMessage(err, "No s'ha pogut desar la configuració. Torna-ho a provar."));
    } finally {
      setSavingSettings(false);
    }
  };

  const openWedding = async (wedding: AdminWedding) => {
    setSelected(wedding);
    setRows([]);
    setSelectedFeatures(EMPTY_FEATURES);
    setRowsLoading(true);
    try {
      // Same data the public manager loads: without the per-wedding features the
      // shared dashboard would hide the optional columns (allergens, transport, songs).
      const [confirmations, settings] = await Promise.all([
        fetchConfirmations(wedding.id),
        fetchWeddingSettings(wedding.id).catch((err) => {
          onError(err);
          return null;
        }),
      ]);
      setRows(confirmations);
      if (settings) setSelectedFeatures(settings.features);
    } catch (err) {
      onError(err);
      setSelected(null);
    } finally {
      setRowsLoading(false);
    }
  };

  const closeWedding = () => {
    setSelected(null);
    setRows([]);
    setSelectedFeatures(EMPTY_FEATURES);
    setSelectedSummary(null);
  };

  const q = query.trim().toLowerCase();
  const matching = weddings.filter((w) => !q || w.title.toLowerCase().includes(q) || w.slug.includes(q));
  const openCount = matching.filter(isOpen).length;
  const visible = matching.filter((w) => filter === 'all' || (filter === 'open') === isOpen(w));
  const byDate = (a: AdminWedding, b: AdminWedding) => (a.eventDate ?? '').localeCompare(b.eventDate ?? '');
  const upcoming = visible.filter(isUpcoming).sort(byDate);
  const past = visible.filter((w) => !isUpcoming(w)).sort((a, b) => byDate(b, a));

  const card = (w: AdminWedding) => (
    <div key={w.id} className={styles.weddingCardWrap}>
      <div className={`${styles.surface} ${styles.weddingCard}${isUpcoming(w) ? '' : ` ${styles.past}`}`}>
        <button
          type="button"
          className={styles.weddingCardBody}
          onClick={() => openWedding(w)}
        >
          <span className={styles.cardHead}>
            <span className={styles.rowWho}>
              <span className={styles.weddingTitle}>{w.title}</span>
              <span className={styles.muted}>{formatDate(w.eventDate)}</span>
            </span>
            {isOpen(w) ? <Tag color="green">Confirmacions obertes</Tag> : <Tag>Tancat</Tag>}
          </span>
          <span className={styles.weddingMeta}>
            <span className={styles.iconText}><Icons.guests /> {w.guestCount} convidats</span>
            {w.closingDate && <span className={styles.muted}>Tancament {formatDate(w.closingDate)}</span>}
          </span>
        </button>
        <div className={styles.weddingFooter}>
          <a
            className={`${styles.iconText} ${styles.weddingLink}`}
            href={buildWeddingUrl(w.slug)}
            target="_blank"
            rel="noopener noreferrer"
            title="Obre la pàgina pública del casament"
          >
            <Icons.link /> /weddings/{w.slug}
          </a>
          <button
            type="button"
            className={`${styles.iconText} ${styles.weddingFooterAction}`}
            onClick={() => openWedding(w)}
          >
            Veure confirmacions <Icons.next />
          </button>
        </div>
      </div>
      <div className={styles.weddingCardActions}>
        <Button
          block
          icon={<Icons.guests />}
          className={styles.weddingSettingsButton}
          onClick={() => setManagersWedding(w)}
        >
          Gestors
        </Button>
        <Button
          block
          icon={<Icons.edit />}
          className={styles.weddingSettingsButton}
          onClick={() => openSettings(w)}
        >
          Configuració
        </Button>
        <Button
          block
          icon={<Icons.guests />}
          className={`${styles.weddingSettingsButton} ${styles.weddingActionWide}`}
          onClick={() => setInvitationsWedding(w)}
        >
          Invitacions
        </Button>
      </div>
    </div>
  );

  const section = (title: string, list: AdminWedding[]) => list.length > 0 && (
    <section className={styles.dayGroup}>
      <span className={styles.caption}>{title}</span>
      <div className={`${styles.cardGrid} ${styles.cardGridWide}`}>{list.map(card)}</div>
    </section>
  );

  const dashboardProps = selected && {
    weddingTitle: selected.title,
    rows,
    stats: computeStats(rows),
    onLogout: closeWedding,
    embedded: true,
    onSelectInvitation: (id: number) => setSelectedSummary(buildSummary(rows, id)),
  };

  const qrInvitations = uniqueInvitationQrItems(rows);

  const countLabel = (label: string, n: number) => (
    <span className={styles.segmentLabel}>{label}<span className={styles.count}>{n}</span></span>
  );

  return (
    <>
      <PageHeader
        title="Casaments"
        actions={[{ label: 'Nou casament', icon: 'create', primary: true, onClick: () => setCreateOpen(true) }]}
      />
      <div className={styles.body}>
        <div className={styles.toolbar}>
          <Input
            allowClear
            prefix={<Icons.search />}
            placeholder="Cerca per nom de la parella o enllaç"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={styles.search}
          />
          <div className={styles.segmentScroll}>
            <Segmented<WeddingFilter>
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: countLabel('Tots', matching.length) },
                { value: 'open', label: countLabel(isMobile ? 'Oberts' : 'Confirmacions obertes', openCount) },
                { value: 'closed', label: countLabel('Tancats', matching.length - openCount) },
              ]}
            />
          </div>
        </div>

        <Spin spinning={loading}>
          {visible.length === 0 ? (
            <Empty
              className={styles.empty}
              description={weddings.length ? 'Cap casament amb aquests filtres' : 'No hi ha casaments'}
            />
          ) : (
            <div className={styles.stack}>
              {section('Propers', upcoming)}
              {section('Passats', past)}
            </div>
          )}
        </Spin>
      </div>

      {/* Wider than the 900px default: the embedded manager table carries the number,
          transport, allergens and notes columns. */}
      <Drawer
        width={isMobile ? '100%' : 'min(1320px, calc(100vw - 48px))'}
        open={!!selected}
        onClose={closeWedding}
        title={selected?.title ?? ''}
        extra={selected && (
          <WeddingQrArchiveButton weddingSlug={selected.slug} invitations={qrInvitations} />
        )}
      >
        {rowsLoading ? (
          <Spin />
        ) : (
          dashboardProps &&
          (isMobile ? <ManagerMobileDashboard {...dashboardProps} /> : <ManagerDesktopDashboard {...dashboardProps} features={selectedFeatures} />)
        )}
      </Drawer>

      <Drawer
        width={isMobile ? '100%' : 640}
        open={createOpen}
        onClose={closeCreate}
        title="Nou casament"
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={submitCreate}
          disabled={creating}
          initialValues={{ features: EMPTY_FEATURES, photos: [] }}
        >
          <Form.Item name="title" label="Títol" rules={[{ required: true, message: 'Camp obligatori' }]}>
            <Input placeholder="Carla & Joel" />
          </Form.Item>
          <Form.Item
            name="slug"
            label="Enllaç web (slug)"
            rules={[
              { required: true, message: 'Camp obligatori' },
              { pattern: /^[a-z0-9-]+$/, message: 'Només minúscules, números i guions' },
            ]}
          >
            <Input placeholder="carla-i-joel" />
          </Form.Item>
          <Form.Item name="eventDate" label="Data del casament">
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="closingDate" label="Tancament de confirmacions">
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="codeLength" label="Llargada del codi d'invitació" initialValue={6}>
            <InputNumber min={6} max={12} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            label="Fitxer de convidats (Excel)"
            name="guestFile"
            valuePropName="fileList"
            getValueFromEvent={(e) => e?.fileList}
            rules={[{ required: true, message: 'Cal el fitxer de convidats' }]}
          >
            <Upload maxCount={1} accept=".xlsx,.xls" beforeUpload={() => false}>
              <Button>Selecciona el fitxer</Button>
            </Upload>
          </Form.Item>

          <WeddingContentFields />
          <WeddingPhotoFields />

          {createError && (
            <Form.Item>
              <Alert type="warning" showIcon message={createError} />
            </Form.Item>
          )}

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={creating} block>
              Crear casament
            </Button>
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        width={isMobile ? '100%' : 720}
        open={settingsOpen}
        onClose={closeSettings}
        title={settingsWedding ? `Configuració · ${settingsWedding.title}` : 'Configuració'}
      >
        <Spin spinning={settingsLoading}>
          {settingsWedding && <WeddingQrCard weddingSlug={settingsWedding.slug} />}
          <Form form={settingsForm} layout="vertical" onFinish={submitSettings} disabled={savingSettings}>
            <WeddingContentFields />
            <WeddingPhotoFields />

            {settingsError && (
              <Form.Item>
                <Alert type="warning" showIcon message={settingsError} />
              </Form.Item>
            )}

            <Form.Item>
              <Button type="primary" htmlType="submit" loading={savingSettings} block>
                Desar configuració
              </Button>
            </Form.Item>
          </Form>
        </Spin>
      </Drawer>

      <ManagerInvitationDrawer
        features={selectedFeatures}
        summary={selectedSummary}
        inviteLink={selected ? invitationLink : undefined}
        onClose={() => setSelectedSummary(null)}
      />

      <WeddingManagersDrawer
        open={!!managersWedding}
        wedding={managersWedding}
        onClose={() => setManagersWedding(null)}
      />

      <WeddingInvitationsDrawer
        open={!!invitationsWedding}
        wedding={invitationsWedding}
        onClose={() => setInvitationsWedding(null)}
      />
    </>
  );
};
