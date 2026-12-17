import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import loginHero from '@/assets/login-hero.jpg';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const registerAccount = useMockDataStore((state) => state.registerAccount);
  const authenticate = useMockDataStore((state) => state.authenticate);
  const wallets = useMockDataStore((state) => state.wallets);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    const result = registerAccount(fullName, email, password);
    if (!result.ok) {
      setError(result.error ?? 'Không thể tạo tài khoản demo.');
      return;
    }

    const account = authenticate(email, password);
    if (!account.ok || !account.user) {
      setError(account.error ?? 'Tạo tài khoản thành công nhưng không thể đăng nhập.');
      return;
    }

    const wallet = wallets.find((item) => item.userId === account.user?.userId);
    login(
      {
        id: account.user.userId,
        email: account.user.email,
        fullName: account.user.fullName,
        role: account.user.role,
        balance: wallet?.balance ?? 5000000,
      },
      'mock-demo-session',
    );
    navigate('/dashboard');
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
            <h1 className="auth-story-title">Bắt đầu trải nghiệm tài chính thông minh.</h1>
            <p className="auth-story-copy">Tài khoản thử nghiệm được lưu trong trình duyệt và không cần kết nối backend.</p>
          </div>
          <span className="auth-story-copy" style={{ fontSize: 10 }}>SmartBank AI · Môi trường nghiên cứu</span>
        </section>

        <section className="auth-form-side">
          <div className="auth-theme-toggle"><ThemeToggle /></div>
          <div className="auth-form">
            <Link to="/" className="auth-mobile-brand">
              <span className="landing-brand-mark"><ShieldCheck size={18} /></span> SmartBank AI
            </Link>
            <h2 className="page-title" style={{ fontSize: 28 }}>Tạo tài khoản mới</h2>
            <p className="page-subtitle" style={{ marginBottom: 26 }}>Tạo ví demo để khám phá các luồng giao dịch.</p>

            <form onSubmit={handleSubmit} className="form-grid">
              <Input
                label="Họ và tên"
                type="text"
                autoComplete="name"
                placeholder="Nguyễn Văn A"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                leftIcon={<UserRound size={15} />}
                required
              />
              <Input
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                leftIcon={<Mail size={15} />}
                required
              />
              <Input
                label="Mật khẩu"
                type="password"
                autoComplete="new-password"
                placeholder="Tối thiểu 6 ký tự"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                leftIcon={<LockKeyhole size={15} />}
                minLength={6}
                required
              />
              <Input
                label="Xác nhận mật khẩu"
                type="password"
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                leftIcon={<LockKeyhole size={15} />}
                required
              />
              {error && <p className="field-error" role="alert">{error}</p>}
              <Button type="submit" size="lg" className="w-full">
                Tạo tài khoản <ArrowRight size={16} />
              </Button>
            </form>

            <p className="page-subtitle" style={{ marginTop: 24 }}>
              Đã có tài khoản? <Link to="/login" className="inline-link">Đăng nhập</Link>
            </p>
            <div className="demo-banner" style={{ marginTop: 18 }}>
              <ShieldCheck size={15} />
              <span>Dữ liệu tài khoản demo được lưu cục bộ trên thiết bị này.</span>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
