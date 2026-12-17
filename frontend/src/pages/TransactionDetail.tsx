import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import { formatVND } from '@/utils/currency';
import { formatDate } from '@/utils/format';
import { statusClass, statusLabel } from './Transactions';

export function TransactionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { wallets, transactions } = useMockDataStore();
  const wallet = wallets.find((item) => item.userId === user?.id) ?? wallets[0];
  const transaction = transactions.find((item) => item.transactionId === id || item.reference === id);

  if (!transaction) {
    return (
      <div className="page-stack" style={{ maxWidth: 760, margin: '0 auto' }}>
        <div className="page-heading">
          <div><h1 className="page-title">Không tìm thấy giao dịch</h1><p className="page-subtitle">Mã này không có trong dữ liệu mock hiện tại.</p></div>
          <Button variant="secondary" onClick={() => navigate('/transactions')}><ArrowLeft size={14} /> Lịch sử</Button>
        </div>
      </div>
    );
  }

  const incoming = transaction.type === 'DEPOSIT' || transaction.receiverWalletNumber === wallet?.walletNumber;
  const riskValue = Math.round((transaction.fraudScore ?? 0) * 100);
  const riskClass = transaction.fraudRiskLevel === 'HIGH' ? 'status-danger' : transaction.fraudRiskLevel === 'MEDIUM' ? 'status-warning' : 'status-success';

  return (
    <div className="page-stack" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Chi tiết giao dịch</h1>
          <p className="page-subtitle">Thông tin giao dịch, đánh giá rủi ro và bút toán đối ứng.</p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/transactions')}><ArrowLeft size={14} /> Quay lại</Button>
      </div>

      <section className="panel">
        <div className="detail-hero">
          <span className="transaction-icon"><ArrowUpRight size={18} /></span>
          <div>
            <span className="section-note">Mã tham chiếu</span>
            <strong className="mono detail-reference">{transaction.reference}</strong>
          </div>
          <span className={`status-pill ${statusClass(transaction.status)}`}>{statusLabel(transaction.status)}</span>
          <strong className={`detail-amount mono ${incoming ? 'amount-in' : 'amount-out'}`}>
            {incoming ? '+' : '−'}{formatVND(transaction.amount)}
          </strong>
        </div>

        <div className="detail-grid">
          <DetailItem label="Loại giao dịch" value={typeLabel(transaction.type)} />
          <DetailItem label="Ngày giờ" value={formatDate(transaction.createdAt)} />
          <DetailItem label="Người gửi" value={transaction.senderName ?? transaction.senderWalletNumber ?? '—'} />
          <DetailItem label="Ví gửi" value={transaction.senderWalletNumber ?? '—'} mono />
          <DetailItem label="Người nhận" value={transaction.receiverName ?? transaction.receiverWalletNumber ?? '—'} />
          <DetailItem label="Ví nhận" value={transaction.receiverWalletNumber ?? '—'} mono />
          <DetailItem label="Danh mục" value={transaction.category ?? '—'} />
          <DetailItem label="Phí giao dịch" value={formatVND(0)} mono />
          <DetailItem label="Nội dung" value={transaction.description} />
        </div>
      </section>

      <section className="panel panel-pad">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 16 }}>
          <div>
            <h2 className="section-title">Đánh giá rủi ro AI</h2>
            <p className="section-note">Kết quả mô phỏng từ phiên bản mô hình gắn với giao dịch.</p>
          </div>
          <span className={`status-pill ${riskClass}`}>
            {transaction.fraudRiskLevel} · {riskValue}/100
          </span>
        </div>
        <div className="risk-score" style={{ marginTop: 15 }}>
          <div className="risk-meter"><span style={{ width: `${riskValue}%` }} /></div>
          <span className="section-note">{transaction.modelVersion ?? 'Không có phiên bản mô hình'}</span>
        </div>
        <p className="detail-explanation">
          {transaction.status === 'FLAGGED'
            ? 'Giao dịch đang được giữ để quản trị viên xem xét.'
            : transaction.fraudRiskLevel === 'LOW'
              ? 'Không có tín hiệu rủi ro cao trong dữ liệu mock của giao dịch này.'
              : 'Giao dịch có tín hiệu cần lưu ý; kiểm tra trạng thái và thông tin đối soát bên dưới.'}
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="section-title">Bút toán sổ cái kép</h2>
            <p className="section-note">Các dòng ghi nợ và ghi có được lưu trong bản ghi giao dịch.</p>
          </div>
          {transaction.ledgerEntries?.length ? <span className="status-pill status-success"><Check size={12} /> Ledger entries</span> : <span className="status-pill status-neutral">Chưa có bút toán</span>}
        </div>
        {transaction.ledgerEntries?.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Tài khoản</th><th>Loại bút toán</th><th className="text-right">Số tiền</th></tr></thead>
              <tbody>
                {transaction.ledgerEntries.map((entry) => (
                  <tr key={entry.entryId}>
                    <td className="mono">{entry.accountName}</td>
                    <td><span className={`status-pill ${entry.entryType === 'DEBIT' ? 'status-warning' : 'status-success'}`}>{entry.entryType}</span></td>
                    <td className="mono text-right">{formatVND(entry.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state">Giao dịch này chưa có chi tiết bút toán.</div>}
      </section>

      <div className="form-actions">
        <Link to="/transactions" className="btn btn-secondary"><ArrowLeft size={14} /> Lịch sử giao dịch</Link>
        {transaction.status === 'FLAGGED' && user?.role === 'ADMIN' ? (
          <Link to="/admin/fraud-alerts" className="btn btn-primary"><ShieldAlert size={14} /> Mở cảnh báo</Link>
        ) : (
          <Link to="/transfer" className="btn btn-primary"><ShieldCheck size={14} /> Chuyển tiền <ArrowRight size={14} /></Link>
        )}
      </div>
    </div>
  );
}

function DetailItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div className="detail-item"><span>{label}</span><strong className={mono ? 'mono' : ''}>{value}</strong></div>;
}

function typeLabel(type: string) {
  return ({ TRANSFER: 'Chuyển khoản', DEPOSIT: 'Nạp tiền', WITHDRAWAL: 'Rút tiền' } as Record<string, string>)[type] ?? type;
}
