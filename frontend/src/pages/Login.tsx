import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import loginHero from '@/assets/login-hero.jpg';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export function Login() {
  const [email, setEmail] = useState('nguyenvana@email.com');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const authenticate = useMockDataStore((state) => state.authenticate);
  const wallets = useMockDataStore((state) => state.wallets);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const result = authenticate(email, password);
    if (!result.ok || !result.user) {
      setError(result.error ?? 'Không thể đăng nhập bằng tài khoản demo này.');
      return;
    }

    const wallet = wallets.find((item) => item.userId === result.user?.userId);
    login(
      {
        id: result.user.userId,
        email: result.user.email,
        fullName: result.user.fullName,
        role: result.user.role,
        balance: wallet?.balance,
      },
      'mock-demo-session',
    );
    navigate(result.user.role === 'ADMIN' ? '/admin/fraud-alerts' : '/dashboard');
  };

  const useDemoAccount = (role: 'CUSTOMER' | 'ADMIN') => {
    setEmail(role === 'ADMIN' ? 'admin@smartbank.com' : 'nguyenvana@email.com');
    setPassword(role === 'ADMIN' ? 'admin123' : 'demo123');
    setError('');
  };

  return (
    <div className="auth-page">
      <main className="auth-shell">
        <section className="auth-story">
          <img src={loginHero} alt="" className="auth-story-image" />
          <Link to="/" className="landing-brand" style={{ color: 'white' }}>
            <span className="landing-brand-mark"><ShieldCheck size={18} /></span> SmartBank AI
          </Link>
          <div>
            <h1 className="auth-story-title">An tâm trong từng giao dịch.</h1>
            <p className="auth-story-copy">Đăng nhập vào tài khoản SmartBank của bạn để quản lý tài chính an toàn.</p>
          </div>
          <span className="auth-story-copy" style={{ fontSize: 10 }}>Môi trường thử nghiệm · Dữ liệu mock chạy cục bộ</span>
        </section>

        <section className="auth-form-side">
          <div className="auth-theme-toggle"><ThemeToggle /></div>
          <div className="auth-form">
            <Link to="/" className="auth-mobile-brand">
              <span className="landing-brand-mark"><ShieldCheck size={18} /></span> SmartBank AI
            </Link>
            <h2 className="page-title" style={{ fontSize: 28 }}>Chào mừng quay lại</h2>
            <p className="page-subtitle" style={{ marginBottom: 26 }}>
              Đăng nhập để tiếp tục quản lý ví và theo dõi hoạt động tài chính.
            </p>

            <form onSubmit={handleSubmit} className="form-grid">
              <Input
                label="Email"
                type="email"
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                leftIcon={<Mail size={15} />}
                required
              />
              <Input
                label="Mật khẩu"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                leftIcon={<LockKeyhole size={15} />}
                required
              />
              {error && <p className="field-error" role="alert">{error}</p>}
              <Button type="submit" size="lg" className="w-full">
                Đăng nhập <ArrowRight size={16} />
              </Button>
            </form>

            <div className="demo-credentials">
              <p><strong>Thử nhanh:</strong> chọn một tài khoản mẫu để điền thông tin.</p>
              <div className="form-actions">
                <Button type="button" variant="secondary" size="sm" onClick={() => useDemoAccount('CUSTOMER')}>Tài khoản khách</Button>
                <Button type="button" variant="secondary" size="sm" onClick={() => useDemoAccount('ADMIN')}>Tài khoản quản trị</Button>
              </div>
            </div>

            <p className="page-subtitle" style={{ marginTop: 24 }}>
              Chưa có tài khoản? <Link to="/register" className="inline-link">Tạo tài khoản mới</Link>
            </p>
            <p className="page-subtitle" style={{ fontSize: 9, marginTop: 18 }}>SmartBank AI — Dành cho mục đích học tập và nghiên cứu.</p>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
