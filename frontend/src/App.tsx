import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { Layout } from '@/components/layout/Layout';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { Landing } from '@/pages/Landing';
import { Login } from '@/pages/Login';
import { Register } from '@/pages/Register';
import { Dashboard } from '@/pages/Dashboard';
import { Wallet } from '@/pages/Wallet';
import { Transfer } from '@/pages/Transfer';
import { Transactions } from '@/pages/Transactions';
import { TransactionDetail } from '@/pages/TransactionDetail';
import { AdminFraud } from '@/pages/AdminFraud';
import {
  AdminAuditLogs,
  AdminDashboard,
  AdminTransactions,
  AdminUsers,
  AdminWallets,
} from '@/pages/AdminManagement';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setChecked(true);
  }, []);

  if (!checked) return null;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  if (user?.role !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function RequireCustomer({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  if (user?.role === 'ADMIN') return <Navigate to="/admin/fraud-alerts" replace />;
  return <>{children}</>;
}

function RequireGuest({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function AuthLayout() {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background">
      {[
        <div key={pathname} className="animate-page-enter">
          <Outlet />
        </div>,
      ]}
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <Routes>
        {/* Public */}
        <Route element={<AuthLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<RequireGuest><Login /></RequireGuest>} />
          <Route path="/register" element={<RequireGuest><Register /></RequireGuest>} />
        </Route>

        {/* Protected app shell */}
        <Route element={<RequireAuth><Layout /></RequireAuth>}>
          <Route path="/dashboard" element={<RequireCustomer><Dashboard /></RequireCustomer>} />
          <Route path="/wallet" element={<RequireCustomer><Wallet /></RequireCustomer>} />
          <Route path="/transfer" element={<RequireCustomer><Transfer /></RequireCustomer>} />
          <Route path="/transactions" element={<RequireCustomer><Transactions /></RequireCustomer>} />
          <Route path="/transactions/:id" element={<RequireCustomer><TransactionDetail /></RequireCustomer>} />
          <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
          <Route path="/admin/fraud-alerts" element={<RequireAdmin><AdminFraud /></RequireAdmin>} />
          <Route path="/admin/transactions" element={<RequireAdmin><AdminTransactions /></RequireAdmin>} />
          <Route path="/admin/users" element={<RequireAdmin><AdminUsers /></RequireAdmin>} />
          <Route path="/admin/wallets" element={<RequireAdmin><AdminWallets /></RequireAdmin>} />
          <Route path="/admin/audit-logs" element={<RequireAdmin><AdminAuditLogs /></RequireAdmin>} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </ThemeProvider>
  );
}