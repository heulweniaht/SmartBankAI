import { useState } from 'react'
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useMockDataStore } from '../../store/mockDataStore'
import { useToastStore } from '../../store/toastStore'
import { PageTransition } from '../ui/PageTransition'
import {
  ShieldAlert, AlertTriangle, List, Users, Wallet, FileText,
  LogOut, LayoutDashboard, Menu, RotateCcw
} from 'lucide-react'
import { clsx } from 'clsx'

const routeTitles: Record<string, string> = {
  '/admin': 'Tổng quan vận hành & Rủi ro',
  '/admin/fraud-alerts': 'Điều tra cảnh báo gian lận AI',
  '/admin/transactions': 'Tra cứu giao dịch & Đối soát Ledger',
  '/admin/users': 'Quản lý tài khoản người dùng',
  '/admin/wallets': 'Quản lý ví điện tử VND',
  '/admin/audit-logs': 'Nhật ký quản trị bất biến',
}

export default function AdminLayout() {
  const { user, logout } = useAuthStore()
  const { fraudAlerts, resetDemoData } = useMockDataStore()
  const showToast = useToastStore((s) => s.showToast)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const pendingCount = fraudAlerts.filter((a) => a.status === 'PENDING').length
  const pageTitle = routeTitles[pathname] ?? 'SmartBank Admin Console'

  const navItems = [
    { to: '/admin',              icon: LayoutDashboard, label: 'Dashboard'    },
    { to: '/admin/fraud-alerts', icon: AlertTriangle,   label: 'Fraud Alerts', badge: pendingCount },
    { to: '/admin/transactions', icon: List,            label: 'Giao dịch'    },
    { to: '/admin/users',        icon: Users,           label: 'Người dùng'   },
    { to: '/admin/wallets',      icon: Wallet,          label: 'Ví điện tử'   },
    { to: '/admin/audit-logs',   icon: FileText,        label: 'Audit Logs'   },
  ]

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleResetDemo = () => {
    resetDemoData()
    showToast({ type: 'info', title: 'Đã đặt lại dữ liệu demo Admin' })
  }

  return (
    <div className="flex h-screen bg-[#f4f6f9] text-[#0f172a]">
      {sidebarOpen && (
        <div
          className="animate-backdrop-enter fixed inset-0 z-20 bg-[#2c0b16]/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Admin Crimson-Oxide Rail (clearly distinguished from Customer rail) */}
      <aside
        className={clsx(
          'fixed lg:static inset-y-0 left-0 z-30 w-64 flex flex-col bg-[#4a1525] border-r border-[#6b1d34] transition-transform duration-200 ease-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#be123c] to-[#f43f5e] flex items-center justify-center shadow-md shadow-rose-950/50">
            <ShieldAlert size={19} className="text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-white text-base tracking-tight">SmartBank</span>
              <span className="text-[10px] bg-white/15 text-rose-100 border border-white/20 px-1.5 py-0.5 rounded font-bold">
                ADMIN
              </span>
            </div>
            <span className="text-[11px] text-rose-200/80 font-medium block">Risk Governance</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                clsx(
                  'group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-[#be123c] text-white shadow-md shadow-rose-950/40'
                    : 'text-rose-100/80 hover:bg-white/10 hover:text-white',
                )
              }
            >
              <Icon size={18} className="transition-transform duration-150 group-hover:scale-105" />
              <span className="flex-1">{label}</span>
              {badge ? (
                <span className="bg-white text-[#9f1239] text-xs px-2 py-0.5 rounded-full font-bold tabular-nums">
                  {badge}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2 bg-[#2c0b16]/50">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-9 h-9 rounded-full bg-[#be123c] border border-rose-300/30 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
              {user?.fullName?.[0] ?? 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.fullName}</p>
              <p className="text-xs text-rose-200/75">Risk Administrator</p>
            </div>
          </div>
          <button
            onClick={handleResetDemo}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-100/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw size={14} /> Đặt lại dữ liệu demo
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-rose-100/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut size={16} /> Đăng xuất
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 flex items-center justify-between px-4 lg:px-8 bg-white border-b border-[#dbe3ee]">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-[#4a1525] cursor-pointer"
              aria-label="Mở menu quản trị"
            >
              <Menu size={20} />
            </button>
            <h2 className="text-sm sm:text-base font-bold text-[#4a1525]">{pageTitle}</h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs bg-[#fef2f2] text-[#9f1239] border border-[#fecdd3] px-3 py-1 rounded-full font-semibold">
              Admin Risk Console · Mock Preview
            </span>
            <div className="text-xs text-slate-600 hidden sm:block">
              Quản trị viên: <strong className="text-[#0f172a]">{user?.fullName}</strong>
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
