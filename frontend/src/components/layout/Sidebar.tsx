import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/cn';
import {
  LayoutDashboard,
  Wallet,
  Send,
  List,
  ShieldAlert,
  LogOut,
  Menu,
  ChevronLeft,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/wallet', label: 'Ví điện tử', icon: Wallet },
  { href: '/transfer', label: 'Chuyển tiền', icon: Send },
  { href: '/transactions', label: 'Lịch sử giao dịch', icon: List },
  { href: '/admin/fraud-alerts', label: 'Cảnh báo gian lận', icon: ShieldAlert },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (href: string) => location.pathname === href;

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 border-r border-border bg-surface transition-transform duration-300',
        collapsed ? '-translate-full' : 'translate-x-0',
        'md:relative md:translate-x-0 md:w-64 md:-ml-px md:z-auto md:border-r md:border-t-0 md:border-b-0'
      )}
      aria-label="Chính điều hướng"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between gap-4 border-b border-border px-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-emerald-500 flex items-center justify-center">
              <span className="text-white text-xs font-bold">S</span>
            </div>
            {!collapsed && (
              <span className="text-sm font-bold text-text-primary tracking-tight">
                SmartBank AI
              </span>
            )}
          </div>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="md:hidden p-1 text-text-secondary hover:text-text-primary focus-ring"
            aria-label="Mở menu"
          >
            {collapsed ? <ChevronLeft size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setCollapsed(false)}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive(item.href)
                    ? 'bg-emerald-500/10 text-emerald-400 border-r-2 border-emerald-500'
                    : 'text-text-secondary hover:text-text-primary hover:bg-slate-800/50'
                )}
              >
                <Icon size={18} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border pt-4 px-3">
          <Link
            to="/logout"
            onClick={() => navigate('/logout')}
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
          >
            <LogOut size={18} />
            <span>Đăng xuất</span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
