import { ExternalLink, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-about">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-mark"><ShieldCheck size={18} /></span>
          SmartBank AI
        </Link>
        <p>Ví điện tử &amp; phát hiện gian lận AI. Chỉ mục đích học tập &amp; nghiên cứu.</p>
      </div>

      <div className="public-footer-contact">
        <h2>Liên hệ</h2>
        <a href="tel:0123456789"><Phone size={14} /> 0123456789</a>
        <span><MapPin size={14} /><address>Đại Cồ Việt, Giải Phóng, Hà Nội</address></span>
        <a href="https://smartbank.com.vn" target="_blank" rel="noopener noreferrer">
          <ExternalLink size={14} /> smartbank.com.vn
        </a>
      </div>

      <nav className="public-footer-links" aria-label="Liên kết chân trang">
        <h2>Điều hướng</h2>
        <Link to="/">Trang chủ</Link>
        <Link to="/login">Đăng nhập</Link>
        <Link to="/register">Tạo tài khoản</Link>
      </nav>
    </footer>
  );
}
