import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useMockDataStore } from '../../store/mockDataStore'
import { useToastStore } from '../../store/toastStore'
import { PageTransition } from '../ui/PageTransition'
import {
  LayoutDashboard, ArrowLeftRight, List, BarChart2,
  CreditCard, User, LogOut, ShieldCheck, Menu, Bell, RotateCcw, Check, Sparkles
} from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import { clsx } from 'clsx'
import { formatDate } from '../../utils/format'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Tổng quan ví' },
  { to: '/transfer', icon: ArrowLeftRight, label: 'Chuyển tiền' },
  { to: '/transactions', icon: List, label: 'Giao dịch' },
  { to: '/analytics', icon: BarChart2, label: 'Phân tích AI' },
  { to: '/payments', icon: CreditCard, label: 'Nạp / Rút tiền' },
  { to: '/profile', icon: User, label: 'Hồ sơ' },
]

const routeTitles: Record<string, string> = {
  '/': 'Tổng quan tài khoản',
  '/transfer': 'Chuyển tiền nội bộ',
  '/transactions': 'Lịch sử giao dịch',
  '/analytics': 'Phân tích & Dự báo AI',
  '/payments': 'Nạp / Rút tiền',
  '/profile': 'Hồ sơ & Người thụ hưởng',
}

export default function AppLayout() {
  const { user, logout } = useAuthStore()
  const { notifications, markNotificationRead, markAllNotificationsRead, resetDemoData } = useMockDataStore()
  const showToast = useToastStore((s) => s.showToast)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter((n) => !n.read).length
  const pageTitle = routeTitles[pathname] ?? 'SmartBank AI'

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleResetDemo = () => {
    resetDemoData()
    showToast({ type: 'info', title: 'Đã đặt lại dữ liệu demo', message: 'Số dư và giao dịch đã trở về trạng thái ban đầu.' })
  }

  return (
    <div className="flex h-screen bg-[#f4f6f9] text-[#0f172a]">
      {sidebarOpen && (
        <div
          className="animate-backdrop-enter fixed inset-0 z-20 bg-[#091a32]/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Customer Prussian Cobalt Rail */}
      <aside
        className={clsx(
          'fixed lg:static inset-y-0 left-0 z-30 w-64 flex flex-col bg-[#0f294a] border-r border-[#163e72] transition-transform duration-200 ease-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#38bdf8] flex items-center justify-center shadow-md shadow-blue-950/50">
            <ShieldCheck size={19} className="text-white" />
          </div>
          <div>
            <span className="font-bold text-white text-base tracking-tight block leading-tight">SmartBank AI</span>
            <span className="text-[11px] text-blue-200/80 font-medium">Digital Clearinghouse</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                clsx(
                  'group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-[#1d4ed8] text-white shadow-md shadow-blue-950/40'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white',
                )
              }
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} className="transition-transform duration-150 group-hover:scale-105" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2 bg-[#091a32]/50">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-9 h-9 rounded-full bg-[#1d4ed8] border border-blue-400/40 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
              {user?.fullName?.[0] ?? 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.fullName}</p>
              <p className="text-xs text-blue-200/75 truncate">{user?.email}</p>
            </div>
          </div>

          <button
            onClick={handleResetDemo}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-blue-100/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            Đặt lại dữ liệu demo
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut size={16} />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 flex items-center justify-between px-4 lg:px-8 bg-white border-b border-[#dbe3ee]">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-[#0f294a] cursor-pointer"
              aria-label="Mở menu điều hướng"
            >
              <Menu size={20} />
            </button>
            <h2 className="text-sm sm:text-base font-bold text-[#0f294a]">{pageTitle}</h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] px-3 py-1 rounded-full font-semibold">
              <Sparkles size={13} />
              Mock Preview · Ledger Balanced
            </span>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-xl border border-transparent hover:border-[#dbe3ee] hover:bg-[#f4f6f9] text-[#0f294a] transition-colors cursor-pointer"
                aria-label="Thông báo"
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[#be123c] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="animate-modal-enter absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#dbe3ee] shadow-[0_18px_36px_rgba(15,41,74,0.16)] z-40 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#edf1f7] bg-[#f8fafc]">
                    <span className="font-bold text-sm text-[#0f294a]">Thông báo ({unreadCount} mới)</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-xs font-semibold text-[#1d4ed8] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={12} /> Đọc tất cả
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="text-center text-sm text-slate-400 py-8">Chưa có thông báo</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => markNotificationRead(n.id)}
                          className={clsx(
                            'w-full text-left px-4 py-3 hover:bg-[#f4f6f9] transition-colors cursor-pointer',
                            !n.read && 'bg-[#eff6ff]/60',
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className={clsx('text-xs font-bold', !n.read ? 'text-[#0f294a]' : 'text-slate-600')}>
                              {n.title}
                            </p>
                            {!n.read && <span className="w-2 h-2 rounded-full bg-[#1d4ed8] flex-shrink-0 mt-1" />}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                          <p className="text-[11px] text-slate-400 mt-1">{formatDate(n.createdAt)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  )
}
