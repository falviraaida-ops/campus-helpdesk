import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, API_BASE_URL, getAuthToken, setAuthToken } from './api/http';
import { getMe, logout as logoutApi } from './api/auth.api';
import { listCategories } from './api/categories.api';
import { unreadNotificationCount } from './api/notifications.api';
import {
  claimTicket,
  createTicket,
  listTickets,
  resolveTicket,
} from './api/tickets.api';
import { NoticeBanner } from './components/NoticeBanner';
import { Sidebar, type NavItem } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { Icon } from './components/Icon';
import { SINGA } from './constants';
import { LoginScreen } from './features/auth/LoginScreen';
import { Dashboard } from './features/dashboard/Dashboard';
import { CreateTicketForm } from './features/tickets/CreateTicketForm';
import { TicketsPage } from './features/tickets/TicketsPage';
import { TicketDetailModal } from './features/tickets/TicketDetailModal';
import { VerificationPage } from './features/verification/VerificationPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { noticeFromError } from './utils/errors';
import type { Category, CreateTicketPayload, Ticket } from './types/ticket';
import { ROLE_LABELS, type AuthUser } from './types/auth';
import type { Notice, NoticeKind } from './types/notice';
import type { ViewKey } from './types/navigation';

const VIEW_TITLES: Record<ViewKey, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Ringkasan layanan dalam satu pandangan.' },
  tickets: { title: 'Tiket', subtitle: 'Pantau dan kelola pengaduan kampus.' },
  create: { title: 'Buat Tiket', subtitle: 'Laporkan kendala fasilitas kampus dengan detail yang jelas.' },
  verification: { title: 'Verifikasi', subtitle: 'Periksa kelengkapan laporan sebelum ditangani teknisi.' },
  reports: { title: 'Laporan', subtitle: 'Analisis volume, penyelesaian, SLA, dan kepuasan pelapor.' },
  notifications: { title: 'Notifikasi', subtitle: 'Pembaruan terbaru untuk tiket Anda.' },
  profile: { title: 'Profil', subtitle: 'Kelola data identitas dan keamanan akun.' },
  settings: { title: 'Pengaturan', subtitle: 'Kelola pengguna, kategori, dan kebijakan SLA.' },
};

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(getAuthToken()));
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [pendingTicketId, setPendingTicketId] = useState<number | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [activeView, setActiveView] = useState<ViewKey>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (!getAuthToken()) {
      setIsAuthLoading(false);
      return undefined;
    }

    let ignored = false;
    (async () => {
      try {
        const me = await getMe();
        if (!ignored) setUser(me);
      } catch {
        if (!ignored) {
          setAuthToken(null);
          setUser(null);
        }
      } finally {
        if (!ignored) setIsAuthLoading(false);
      }
    })();

    return () => {
      ignored = true;
    };
  }, []);

  const handleRequestError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      setAuthToken(null);
      setUser(null);
      setTickets([]);
      setCategories([]);
      setUnreadCount(0);
      setNotice(null);
      return;
    }
    setNotice(noticeFromError(error));
  }, []);

  const loadTickets = useCallback(async (options: { silent?: boolean } = {}) => {
    if (!user) return;

    const { silent = false } = options;
    if (!silent) setIsLoading(true);

    try {
      const data = await listTickets();
      setTickets(data);
      setRefreshToken((current) => current + 1);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleRequestError(error);
      } else if (!silent) {
        setNotice(noticeFromError(error));
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [user, handleRequestError]);

  const loadUnread = useCallback(async () => {
    if (!user) return;
    try {
      setUnreadCount(await unreadNotificationCount());
    } catch {
      // Notifikasi bukan data kritis; biarkan hitungan terakhir.
    }
  }, [user]);

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await listCategories());
    } catch (error) {
      setNotice(noticeFromError(error));
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadTickets();
    void loadUnread();
    void loadCategories();
  }, [user, loadTickets, loadUnread, loadCategories]);

  useEffect(() => {
    setActiveView('dashboard');
    setIsSidebarOpen(false);
  }, [user?.id]);

  const handleAuthenticated = useCallback((authUser: AuthUser) => {
    setUser(authUser);
    setNotice(null);
    setSelectedTicketId(null);
    setActiveView('dashboard');
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await logoutApi();
    } catch {
      // Token mungkin sudah kedaluwarsa; tetap bersihkan sesi klien.
    }
    setAuthToken(null);
    setUser(null);
    setTickets([]);
    setCategories([]);
    setUnreadCount(0);
    setNotice(null);
    setSelectedTicketId(null);
    setActiveView('dashboard');
    setIsSidebarOpen(false);
  }, []);

  const refreshData = useCallback(async () => {
    await loadTickets({ silent: true });
    await loadUnread();
  }, [loadTickets, loadUnread]);

  const handleRefresh = useCallback(async () => {
    await loadTickets();
    await loadUnread();
    await loadCategories();
  }, [loadTickets, loadUnread, loadCategories]);

  const handleNotice = useCallback((kind: NoticeKind, title: string, message: string) => {
    setNotice({ kind, title, message });
  }, []);

  const handleCreate = useCallback(async (payload: CreateTicketPayload): Promise<boolean> => {
    try {
      const created = await createTicket(payload);
      setNotice({
        kind: 'success',
        title: 'Tiket berhasil dibuat',
        message: `${created.code} menunggu verifikasi admin. Prioritas ${created.priority}, SLA ${created.slaStatus}.`,
      });
      await refreshData();
      setActiveView('tickets');
      return true;
    } catch (error) {
      handleRequestError(error);
      return false;
    }
  }, [refreshData, handleRequestError]);

  const handleTransition = useCallback(async (ticket: Ticket, action: 'claim' | 'resolve') => {
    setPendingTicketId(ticket.id);
    try {
      const updated = action === 'claim'
        ? await claimTicket(ticket.id, ticket.version)
        : await resolveTicket(ticket.id, ticket.version);

      setNotice({
        kind: 'success',
        title: action === 'claim' ? 'Tiket berhasil diklaim' : 'Tiket berhasil diselesaikan',
        message: `${updated.code} sekarang berstatus ${updated.status} (versi ${updated.version}).`,
      });
      await refreshData();
    } catch (error) {
      handleRequestError(error);

      if (error instanceof ApiError && error.status === 409) {
        await refreshData();
      }
    } finally {
      setPendingTicketId(null);
    }
  }, [refreshData, handleRequestError]);

  const isReporter = user?.role === 'REPORTER';
  const isAdmin = user?.role === 'ADMIN';
  const canManage = user?.role === 'TECHNICIAN' || user?.role === 'ADMIN';

  const allowedViews = useMemo<ViewKey[]>(() => {
    if (isReporter) return ['dashboard', 'tickets', 'create', 'notifications', 'profile'];
    if (isAdmin) return ['dashboard', 'tickets', 'verification', 'reports', 'notifications', 'profile', 'settings'];
    return ['dashboard', 'tickets', 'reports', 'notifications', 'profile'];
  }, [isReporter, isAdmin]);

  const resolvedView: ViewKey = allowedViews.includes(activeView) ? activeView : 'dashboard';

  const openCount = useMemo(
    () => tickets.filter((ticket) => ticket.status === 'Open').length,
    [tickets],
  );
  const pendingVerificationCount = useMemo(
    () => tickets.filter((ticket) => ticket.verificationStatus === 'PENDING').length,
    [tickets],
  );

  if (isAuthLoading) {
    return (
      <div className="splash">
        <span className="brand-mark brand-mark-lg" aria-hidden="true">S</span>
        <span className="splash-spinner" aria-hidden="true" />
        <p>Memeriksa sesi...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    {
      id: 'tickets',
      label: isReporter ? 'Tiket Saya' : 'Antrean Tiket',
      icon: isReporter ? 'ticket' : 'queue',
      badge: isReporter ? undefined : openCount,
    },
    ...(isReporter ? [{ id: 'create' as ViewKey, label: 'Buat Tiket', icon: 'plus' as const }] : []),
    ...(isAdmin
      ? [{ id: 'verification' as ViewKey, label: 'Verifikasi', icon: 'shield' as const, badge: pendingVerificationCount }]
      : []),
    ...(canManage
      ? [{ id: 'reports' as ViewKey, label: 'Laporan', icon: 'chart' as const }]
      : []),
    { id: 'notifications', label: 'Notifikasi', icon: 'bell', badge: unreadCount },
    { id: 'profile', label: 'Profil', icon: 'user' },
    ...(isAdmin ? [{ id: 'settings' as ViewKey, label: 'Pengaturan', icon: 'settings' as const }] : []),
  ];

  const pageMeta = VIEW_TITLES[resolvedView];
  const pageTitle = resolvedView === 'dashboard'
    ? 'Dashboard'
    : resolvedView === 'tickets'
      ? (isReporter ? 'Tiket Saya' : 'Antrean Tiket')
      : pageMeta.title;

  const pageSubtitle = resolvedView === 'dashboard'
    ? `Ringkasan layanan untuk ${ROLE_LABELS[user.role].toLowerCase()}.`
    : pageMeta.subtitle;

  function navigate(view: ViewKey) {
    setActiveView(view);
    setIsSidebarOpen(false);
    if (view === 'create') void loadCategories();
  }

  function openNotificationTicket(ticketId: number) {
    setSelectedTicketId(ticketId);
  }

  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        items={navItems}
        activeView={resolvedView}
        open={isSidebarOpen}
        onNavigate={navigate}
        onLogout={() => void handleLogout()}
        onClose={() => setIsSidebarOpen(false)}
      />

      {isSidebarOpen ? (
        <button
          type="button"
          className="sidebar-overlay"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="Tutup menu"
        />
      ) : null}

      <div className="app-body">
        <Topbar
          title={pageTitle}
          subtitle={pageSubtitle}
          user={user}
          unreadCount={unreadCount}
          isRefreshing={isLoading}
          onOpenNotifications={() => navigate('notifications')}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onRefresh={() => void handleRefresh()}
        />

        <main className="app-main">
          {notice ? (
            <NoticeBanner
              notice={notice}
              onDismiss={() => setNotice(null)}
              onRefresh={() => void handleRefresh()}
              isRefreshing={isLoading}
            />
          ) : null}

          {resolvedView === 'dashboard' ? (
            <Dashboard
              user={user}
              tickets={tickets}
              isLoading={isLoading}
              onNavigate={navigate}
              onViewTicket={(ticket) => setSelectedTicketId(ticket.id)}
            />
          ) : null}

          {resolvedView === 'tickets' ? (
            <TicketsPage
              user={user}
              tickets={tickets}
              isLoading={isLoading}
              pendingTicketId={pendingTicketId}
              onView={(ticket) => setSelectedTicketId(ticket.id)}
              onClaim={(ticket) => void handleTransition(ticket, 'claim')}
              onResolve={(ticket) => void handleTransition(ticket, 'resolve')}
              onGoCreate={() => navigate('create')}
            />
          ) : null}

          {resolvedView === 'create' ? (
            <div className="page">
              <header className="page-head">
                <div>
                  <div className="page-head-title">
                    <h2>Buat Tiket Pengaduan</h2>
                  </div>
                  <p>Ceritakan kendala fasilitas yang Anda temukan agar teknisi dapat menindaklanjuti.</p>
                </div>
                <button type="button" className="btn btn-soft" onClick={() => navigate('tickets')}>
                  <Icon name="arrow-right" size={16} className="flip-x" />
                  Kembali ke tiket
                </button>
              </header>

              <CreateTicketForm user={user} categories={categories} onCreate={handleCreate} />
            </div>
          ) : null}

          {resolvedView === 'verification' ? (
            <VerificationPage
              refreshToken={refreshToken}
              onView={(ticket) => setSelectedTicketId(ticket.id)}
              onChanged={refreshData}
            />
          ) : null}

          {resolvedView === 'reports' ? <ReportsPage tickets={tickets} /> : null}

          {resolvedView === 'notifications' ? (
            <NotificationsPage
              refreshToken={refreshToken}
              onUnreadChange={setUnreadCount}
              onOpenTicket={openNotificationTicket}
            />
          ) : null}

          {resolvedView === 'profile' ? (
            <ProfilePage user={user} onUpdated={setUser} onNotice={handleNotice} />
          ) : null}

          {resolvedView === 'settings' ? (
            <SettingsPage currentUser={user} onNotice={handleNotice} />
          ) : null}
        </main>

        <footer className="app-footer">
          <span>{SINGA.name} — {SINGA.longName}</span>
          <span className="app-footer-dot" aria-hidden="true" />
          <span>API: {API_BASE_URL}</span>
          <span className="app-footer-note">Server adalah sumber kebenaran status, SLA, dan audit.</span>
        </footer>
      </div>

      <TicketDetailModal
        open={selectedTicketId !== null}
        ticketId={selectedTicketId}
        canManage={canManage}
        viewerId={user.id}
        viewerRole={user.role}
        refreshToken={refreshToken}
        pendingTicketId={pendingTicketId}
        onClose={() => setSelectedTicketId(null)}
        onChanged={refreshData}
      />
    </div>
  );
}
