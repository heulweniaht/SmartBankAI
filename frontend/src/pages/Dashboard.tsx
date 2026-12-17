import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Check,
  ChevronRight,
  List,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import { mockForecast, mockSpending, mockSpendingTrendDaily } from '@/mock/data';
import { formatVND } from '@/utils/currency';
import { formatDate } from '@/utils/format';

const categoryNames: Record<string, string> = {
  FOOD_DINING: 'Ăn uống',
  SHOPPING: 'Mua sắm',
  BILLS_UTILITIES: 'Hóa đơn',
  ENTERTAINMENT: 'Giải trí',
  HEALTH: 'Sức khỏe',
};

function GuillocheArt() {
  return (
    <svg className="wallet-card-art" viewBox="0 0 360 300" fill="none" aria-hidden="true">
      <g stroke="white" strokeOpacity=".32" strokeWidth=".7">
        <ellipse cx="225" cy="145" rx="118" ry="118" />
        <ellipse cx="225" cy="145" rx="102" ry="102" />
        <ellipse cx="225" cy="145" rx="86" ry="86" />
        <ellipse cx="225" cy="145" rx="70" ry="70" />
        <ellipse cx="225" cy="145" rx="54" ry="54" />
        <path d="M92 145c45-75 88 75 133 0s88 75 133 0M92 160c45-75 88 75 133 0s88 75 133 0M92 130c45-75 88 75 133 0s88 75 133 0" />
        <path d="M130 42c8 76 8 130 0 206M157 30c8 82 8 154 0 230M184 25c8 82 8 164 0 240M211 25c8 82 8 164 0 240" />
      </g>
      <circle cx="225" cy="145" r="13" stroke="white" strokeOpacity=".55" />
      <circle cx="225" cy="145" r="4" fill="white" fillOpacity=".8" />
    </svg>
  );
}

function transactionAmount(amount: number, type: string, walletNumber: string, senderWalletNumber?: string) {
  if (type === 'DEPOSIT') return amount;
  if (type === 'WITHDRAWAL' || senderWalletNumber === walletNumber) return -amount;
  return amount;
}

export function Dashboard() {
  const { user } = useAuthStore();
  const { wallets, transactions } = useMockDataStore();
  const wallet = wallets.find((item) => item.userId === user?.id) ?? wallets[0];
  const recentTransactions = transactions
    .filter((transaction) =>
      transaction.senderWalletNumber === wallet?.walletNumber ||
      transaction.receiverWalletNumber === wallet?.walletNumber,
    )
    .slice(0, 4);
  const forecastProgress = Math.min(
    100,
    (mockForecast.currentMonthSpent / mockForecast.forecastEndOfMonth) * 100,
  );
  const chartMax = Math.max(...mockSpendingTrendDaily.map((point) => point.amount));
  const chartPoints = mockSpendingTrendDaily.map((point, index) => ({
    ...point,
    x: 16 + (index * 408) / Math.max(mockSpendingTrendDaily.length - 1, 1),
    y: 112 - (point.amount / chartMax) * 86,
  }));
  const chartLine = chartPoints.map((point, index) =>
    `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`,
  ).join(' ');
  const chartArea = `${chartLine} L 424 116 L 16 116 Z`;
  const peakDay = mockSpendingTrendDaily.reduce(
    (peak, point) => point.amount > peak.amount ? point : peak,
    mockSpendingTrendDaily[0],
  ).date;

  if (!wallet) {
    return <div className="empty-state panel"><strong>Chưa có ví demo</strong>Hãy đăng ký tài khoản để tạo ví thử nghiệm.</div>;
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Tổng quan</h1>
          <p className="page-subtitle">Xin chào, {user?.fullName}. Số dư và hoạt động ví của bạn ở đây.</p>
        </div>
        <span className="status-pill status-success"><span className="environment-dot" /> Ví đang hoạt động</span>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-main">
          <section className="wallet-card" aria-label="Số dư ví chính">
            <GuillocheArt />
            <div className="wallet-meta">
              <span className="mono">{wallet.walletNumber}</span>
              <span>{wallet.status} · {wallet.currency}</span>
            </div>
            <p className="wallet-balance-label">Số dư khả dụng</p>
            <p className="wallet-balance">{formatVND(wallet.balance)}</p>
            <div className="wallet-actions">
              <Link to="/transfer" className="wallet-action"><ArrowUpRight size={15} /> Chuyển tiền</Link>
              <Link to="/wallet" className="wallet-action"><ArrowDownLeft size={15} /> Nạp / rút</Link>
              <Link to="/transactions" className="wallet-action"><List size={15} /> Giao dịch</Link>
            </div>
          </section>

          <section className="panel panel-pad">
            <div className="panel-head" style={{ padding: 0, border: 0, marginBottom: 16 }}>
              <div>
                <h2 className="section-title">Luồng thanh toán &amp; kiểm soát rủi ro</h2>
                <p className="section-note">Mỗi giao dịch đi qua kiểm tra rủi ro trước khi ghi sổ.</p>
              </div>
              <span className="status-pill status-success"><ShieldCheck size={12} /> Đang bảo vệ</span>
            </div>
            <div className="clearing-flow" aria-label="Ví nguồn, kiểm tra AI, sổ cái kép">
              <div className="flow-node">
                <strong>Ví nguồn</strong>
                <span className="mono">{wallet.walletNumber}</span>
              </div>
              <div className="flow-connector" />
              <div className="flow-node ai">
                <strong>AI Fraud Check</strong>
                <span>xgb-fraud-v1.2 · Theo giao dịch</span>
              </div>
              <div className="flow-connector" />
              <div className="flow-node">
                <strong>Double-entry ledger</strong>
                <span><Check size={11} style={{ display: 'inline', verticalAlign: '-2px' }} /> Debit = Credit</span>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="section-title">Giao dịch gần đây</h2>
                <p className="section-note">Các khoản thu chi mới nhất trong ví.</p>
              </div>
              <Link to="/transactions" className="inline-link">Xem tất cả <ChevronRight size={13} /></Link>
            </div>
            {recentTransactions.length ? (
              <div className="transaction-list">
                {recentTransactions.map((transaction) => {
                  const amount = transactionAmount(
                    transaction.amount,
                    transaction.type,
                    wallet.walletNumber,
                    transaction.senderWalletNumber,
                  );
                  return (
                    <Link
                      className="transaction-row"
                      to={`/transactions/${transaction.transactionId}`}
                      key={transaction.transactionId}
                    >
                      <span className="transaction-main">
                        <span className="transaction-icon">
                          {amount >= 0 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        </span>
                        <span className="transaction-copy">
                          <strong>{transaction.description}</strong>
                          <span>{transaction.reference} · {formatDate(transaction.createdAt)}</span>
                        </span>
                      </span>
                      <span className="transaction-value">
                        <strong className={amount >= 0 ? 'amount-in' : 'amount-out'}>
                          {amount > 0 ? '+' : ''}{formatVND(amount)}
                        </strong>
                        <BadgeForStatus status={transaction.status} />
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : <div className="empty-state">Chưa có giao dịch trong ví này.</div>}
          </section>
        </div>

        <aside className="dashboard-aside">
          <div className="stat-grid">
            <div className="stat-tile">
              <span className="stat-label">Chi tiêu tháng này</span>
              <strong className="stat-value">{formatVND(mockSpending.totalSpent)}</strong>
              <span className="stat-detail">Dữ liệu mock · Tháng 12</span>
            </div>
            <div className="stat-tile">
              <span className="stat-label">Dự báo cuối tháng</span>
              <strong className="stat-value">{formatVND(mockForecast.forecastEndOfMonth)}</strong>
              <span className="stat-detail">Mô hình {transactions[0]?.modelVersion ?? 'AI'}</span>
            </div>
          </div>

          <section className="panel panel-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
              <div>
                <h2 className="section-title">Dự báo chi tiêu</h2>
                <p className="section-note">Đã dùng {formatVND(mockForecast.currentMonthSpent)} trong dự báo.</p>
              </div>
              <TrendingIcon />
            </div>
            <div className="forecast-track" aria-label={`Đã sử dụng ${Math.round(forecastProgress)} phần trăm dự báo`}>
              <div className="forecast-fill" style={{ width: `${forecastProgress}%` }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, color: '#667b92', fontSize: 9 }}>
              <span>Hiện tại</span><span>{Math.round(forecastProgress)}%</span><span>Dự báo</span>
            </div>
          </section>

          <section className="panel panel-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10 }}>
              <div>
                <h2 className="section-title">Diễn biến chi tiêu</h2>
                <p className="section-note">Theo ngày · 1–13/12</p>
              </div>
              <span className="status-pill status-neutral">Mock data</span>
            </div>
            <div className="spending-chart" style={{ width: '100%', height: 154, marginTop: 12 }}>
              <svg
                viewBox="0 0 440 150"
                preserveAspectRatio="none"
                role="img"
                aria-label={`Biểu đồ chi tiêu hằng ngày từ ngày 1 đến 13 tháng 12. Ngày cao nhất: ${peakDay}.`}
                style={{ width: '100%', height: '100%', overflow: 'visible' }}
              >
                <desc>{chartPoints.map((point) => `${point.date}: ${formatVND(point.amount)}`).join('. ')}</desc>
                {[30, 70, 110].map((y) => <line key={y} x1="12" x2="428" y1={y} y2={y} stroke="#e8eef5" strokeWidth="1" />)}
                <path className="spending-area" d={chartArea} fill="#1d4ed8" fillOpacity=".08" />
                <path className="spending-line" pathLength="1" d={chartLine} fill="none" stroke="#1d4ed8" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
                {chartPoints.filter((_, index) => index % 3 === 0 || index === chartPoints.length - 1).map((point) => (
                  <g key={point.date}>
                    <circle className="spending-point" cx={point.x} cy={point.y} r="2.5" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                    <text x={point.x} y="140" fill="#667b92" fontSize="9" textAnchor="middle">{point.date}</text>
                  </g>
                ))}
              </svg>
            </div>
            <div style={{ display: 'grid', gap: 11, marginTop: 8 }}>
              {mockSpending.breakdown.slice(0, 3).map((category) => (
                <div key={category.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 10 }}>
                    <span style={{ color: '#53677f' }}>{categoryNames[category.label] ?? category.label}</span>
                    <strong className="mono" style={{ color: '#12243a', fontSize: 9 }}>{formatVND(category.amount)}</strong>
                  </div>
                  <div className="forecast-track" style={{ height: 4, marginTop: 5 }}>
                    <div className="forecast-fill" style={{ width: `${category.percentage}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="demo-banner">
            <Banknote size={15} />
            <span>Đây là môi trường thử nghiệm. Giao dịch được xử lý bằng dữ liệu mock lưu trong trình duyệt.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

function TrendingIcon() {
  return <ArrowRight size={15} color="#1d4ed8" aria-hidden="true" />;
}

function BadgeForStatus({ status }: { status: string }) {
  const variant = status === 'SUCCESS' ? 'status-success' : status === 'FLAGGED' ? 'status-danger' : 'status-warning';
  const label = status === 'SUCCESS' ? 'Hoàn tất' : status === 'FLAGGED' ? 'Cần kiểm tra' : status === 'FAILED' ? 'Thất bại' : 'Đang xử lý';
  return <span className={`status-pill ${variant}`} style={{ marginTop: 4 }}>{label}</span>;
}
