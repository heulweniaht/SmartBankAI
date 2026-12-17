import { Button } from '@/components/ui/button';
import { Bell, User, ChevronDown } from 'lucide-react';

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/95">
      <div className="flex h-16 items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-3 hidden md:flex">
          <div className="h-5 w-0.5 bg-border" />
          <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">
            Ngân hàng số &amp; Quản trị rủi ro AI
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex flex-col items-end gap-1">
            <p className="text-sm font-medium text-text-primary">Xin chào, Khách hàng</p>
            <p className="text-xs text-text-secondary">Tài khoản chính</p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-text-secondary hover:border-emerald-500 hover:text-emerald-400 transition-colors">
            <User size={16} />
          </div>
        </div>
      </div>
    </header>
  );
}
