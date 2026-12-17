import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import riskBanner from '@/assets/ai-risk-banner.jpg';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

const proofPoints = [
  { value: '99.9%', label: 'Tỷ lệ thành công giao dịch' },
  { value: '< 1s', label: 'Thời gian phát hiện rủi ro' },
  { value: '24/7', label: 'Giám sát an toàn' },
];

const features = [
  {
    icon: ShieldCheck,
    title: 'Bảo mật đa lớp',
    description: 'Mã hóa đầu cuối, xác thực hai yếu tố và giám sát tài khoản liên tục.',
  },
  {
    icon: ArrowUpRight,
    title: 'Chuyển tiền tức thì',
    description: 'Gửi tiền cho bất kỳ ai trong mạng lưới SmartBank trong giây lát.',
  },
  {
    icon: TrendingUp,
    title: 'Phân tích chi tiêu AI',
    description: 'Hệ thống phân loại giao dịch và dự báo xu hướng tài chính của bạn.',
  },
  {
    icon: LockKeyhole,
    title: 'Kiểm soát rủi ro',
    description: 'AI đánh giá từng giao dịch, chặn ngay các hoạt động đáng ngờ.',
  },
];

export function Landing() {
  return (
    <div className="landing-page">
      <nav className="landing-nav" aria-label="Điều hướng">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-mark"><ShieldCheck size={18} /></span>
          SmartBank AI
        </Link>
        <div className="landing-links">
          <ThemeToggle />
          <Link to="/login">Đăng nhập</Link>
          <Link to="/register" className="btn btn-primary btn-sm">Tạo tài khoản <ArrowRight size={14} /></Link>
        </div>
      </nav>

      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <span className="status-pill status-success"><Sparkles size={12} /> AI giám sát rủi ro theo thời gian thực</span>
            <h1>Tiền của bạn, được AI bảo vệ</h1>
            <p>
              Ví điện tử an toàn, chuyển tiền ngay lập tức, và hệ thống rủi ro thông minh
              phát hiện hoạt động bất thường trước khi nó xảy ra.
            </p>
            <div className="form-actions" style={{ marginTop: 26 }}>
              <Link to="/register" className="btn btn-primary btn-lg">Bắt đầu miễn phí <ArrowRight size={16} /></Link>
              <Link to="/login" className="btn btn-secondary btn-lg">Đăng nhập</Link>
            </div>
            <div className="landing-proof" aria-label="Chỉ số hệ thống">
              {proofPoints.map((point) => (
                <div className="proof-item" key={point.label}>
                  <strong>{point.value}</strong>
                  <span>{point.label}</span>
                </div>
              ))}
            </div>
          </div>
          <img
            src={riskBanner}
            className="landing-art"
            alt="Minh họa khiên bảo vệ và các điểm kiểm soát giao dịch"
          />
        </section>

        <section className="landing-section">
          <div className="landing-section-inner">
            <h2 className="landing-section-title">Một lớp kiểm soát rõ ràng cho mọi giao dịch.</h2>
            <div className="feature-list">
              {features.map(({ icon: Icon, title, description }) => (
                <article className="feature-item" key={title}>
                  <div className="feature-icon"><Icon size={17} strokeWidth={1.8} /></div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-section-inner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
            <div>
              <h2 className="landing-section-title" style={{ marginBottom: 8 }}>Sẵn sàng quản lý tài chính thông minh?</h2>
              <p className="page-subtitle">Tham gia SmartBank AI để bắt đầu trải nghiệm ví điện tử và kiểm soát rủi ro.</p>
            </div>
            <Link to="/register" className="btn btn-primary btn-lg">Tạo tài khoản miễn phí <ArrowRight size={16} /></Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
