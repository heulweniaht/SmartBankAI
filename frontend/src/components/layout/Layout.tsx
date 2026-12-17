import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  FileClock,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
  X,
  Check,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

const customerLinks = [
  { to: '/dashboard', label: 'Tổng quan ví', icon: LayoutDashboard },
  { to: '/wallet', label: 'Ví điện tử', icon: Wallet },
  { to: '/transfer', label: 'Chuyển tiền', icon: ArrowLeftRight },
  { to: '/transactions', label: 'Lịch sử giao dịch', icon: List },
];

const adminLinks = [
  { to: '/admin', label: 'Tổng quan vận hành', icon: LayoutDashboard },
  { to: '/admin/fraud-alerts', label: 'Cảnh báo gian lận', icon: ShieldAlert },
  { to: '/admin/transactions', label: 'Giao dịch & Ledger', icon: ArrowLeftRight },
  { to: '/admin/users', label: 'Quản lý tài khoản', icon: Users },
  { to: '/admin/wallets', label: 'Quản lý ví điện tử', icon: Wallet },
  { to: '/admin/audit-logs', label: 'Nhật ký quản trị', icon: FileClock },
];

export function Layout() {
  const { user, logout } = useAuthStore();
  const {
    notifications,
    fraudAlerts,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  } = useMockDataStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAdmin = user?.role === 'ADMIN';
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const title = isAdmin
    ? ({
        '/admin': 'Tổng quan vận hành & rủi ro',
        '/admin/fraud-alerts': 'Điều tra cảnh báo gian lận',
        '/admin/transactions': 'Giao dịch & đối soát Ledger',
        '/admin/users': 'Quản lý tài khoản người dùng',
        '/admin/wallets': 'Quản lý ví điện tử VND',
        '/admin/audit-logs': 'Nhật ký quản trị',
      }[pathname] ?? 'SmartBank Admin')
    : ({
        '/dashboard': 'Tổng quan tài khoản',
        '/wallet': 'Ví điện tử',
        '/transfer': 'Chuyển tiền',
        '/transactions': 'Lịch sử giao dịch',
      }[pathname] ?? (pathname.startsWith('/transactions/') ? 'Chi tiết giao dịch' : 'SmartBank AI'));
  const links: Array<{ to: string; label: string; icon: LucideIcon; count?: number }> = isAdmin
    ? adminLinks.map((link) => link.to === '/admin/fraud-alerts'
        ? { ...link, count: fraudAlerts.filter((alert) => alert.status === 'PENDING').length }
        : link)
    : customerLinks;

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleReset = () => {
    resetDemoData();
    setNotificationsOpen(false);
  };

  return (
    <div className={`app-frame${isAdmin ? ' admin' : ''}${sidebarCollapsed ? ' rail-collapsed' : ''}`}>
      {sidebarOpen && (
        <button
          type="button"
          className="mobile-overlay"
          aria-label="Đóng menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside id="app-navigation-rail" className={`app-rail${sidebarOpen ? ' open' : ''}`} aria-label="Điều hướng chính">
        <div className="rail-header">
          <NavLink
            to={isAdmin ? '/admin' : '/dashboard'}
            className="app-brand"
            aria-label={`SmartBank AI${isAdmin ? ' · Admin' : ''}`}
            title={`SmartBank AI${isAdmin ? ' · Admin' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="app-brand-mark">{isAdmin ? <ShieldAlert size={20} /> : <ShieldCheck size={20} />}</span>
            <span className="app-brand-copy">
              <span className="app-brand-name">SmartBank AI{isAdmin ? ' · Admin' : ''}</span>
              <span className="app-brand-caption">{isAdmin ? 'Risk governance' : 'Digital clearinghouse'}</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="icon-button rail-close-button"
            aria-label="Đóng menu"
            aria-controls="app-navigation-rail"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="rail-nav" aria-label="Các trang">
          {links.map(({ to, label, icon: Icon, count }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) => `rail-link${isActive ? ' active' : ''}`}
              aria-label={label}
              title={label}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {count ? <span className="rail-count">{count}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="rail-footer">
          <div className="rail-profile">
            <span className="profile-avatar">{user?.fullName?.trim().charAt(0) || 'S'}</span>
            <span className="rail-profile-copy">
              <strong>{user?.fullName || 'Người dùng demo'}</strong>
              <span>{isAdmin ? 'Quản trị rủi ro' : user?.email}</span>
            </span>
          </div>
          <button type="button" className="rail-utility" aria-label="Đặt lại dữ liệu demo" title="Đặt lại dữ liệu demo" onClick={handleReset}>
            <RotateCcw size={14} /><span>Đặt lại dữ liệu demo</span>
          </button>
          <button type="button" className="rail-utility" aria-label="Đăng xuất" title="Đăng xuất" onClick={handleLogout}>
            <LogOut size={14} /><span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="app-workspace">
        <header className="app-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button mobile-menu-button"
              aria-label={sidebarOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={sidebarOpen}
              aria-controls="app-navigation-rail"
              onClick={() => setSidebarOpen((open) => !open)}
            >
              {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <button
              type="button"
              className="icon-button desktop-rail-toggle"
              aria-label={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              aria-expanded={!sidebarCollapsed}
              aria-controls="app-navigation-rail"
              title={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <h2 className="topbar-title">{title}</h2>
          </div>
          <div className="topbar-actions">
            <span className="environment-tag"><span className="environment-dot" /> Chế độ thử nghiệm · Dữ liệu mock</span>
            <ThemeToggle />
            <div className="relative" ref={notificationRef}>
              <button
                type="button"
                className="icon-button"
                aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ''}`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
              >
                <Bell size={18} />
                {unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}
              </button>
              {notificationsOpen && (
                <div className="notification-panel">
                  <div className="notification-heading">
                    <span>Thông báo{unreadCount ? ` · ${unreadCount} mới` : ''}</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="inline-link"
                        onClick={markAllNotificationsRead}
                      >
                        <Check size={12} /> Đọc tất cả
                      </button>
                    )}
                  </div>
                  {notifications.length ? notifications.slice(0, 6).map((notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      className={`notification-item${notification.read ? '' : ' unread'}`}
                      onClick={() => markNotificationRead(notification.id)}
                    >
                      <strong>{notification.title}</strong>
                      <span>{notification.message}</span>
                      <time>{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(notification.createdAt))}</time>
                    </button>
                  )) : <div className="empty-state">Chưa có thông báo.</div>}
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="page-scroll">
          {[
            <div key={pathname} className="page-content animate-page-enter">
              <Outlet />
            </div>,
          ]}
        </main>
      </div>
    </div>
  );
}
