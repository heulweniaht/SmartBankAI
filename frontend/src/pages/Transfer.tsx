import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import type { TransactionResponse } from '@/types/api';
import { formatVND } from '@/utils/currency';

type TransferStep = 'form' | 'confirm' | 'success';

export function Transfer() {
  const { user } = useAuthStore();
  const { wallets, executeTransfer } = useMockDataStore();
  const wallet = wallets.find((item) => item.userId === user?.id) ?? wallets[0];
  const recipients = useMemo(
    () => wallets.filter((item) => item.walletId !== wallet?.walletId && item.status === 'ACTIVE'),
    [wallets, wallet?.walletId],
  );
  const [recipientId, setRecipientId] = useState(recipients[0]?.walletId ?? '');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [step, setStep] = useState<TransferStep>('form');
  const [error, setError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [transaction, setTransaction] = useState<TransactionResponse | null>(null);

  const recipient = recipients.find((item) => item.walletId === recipientId) ?? recipients[0];
  const amountValue = Number(amount.replace(/[^\d]/g, ''));
  const canTransfer = Boolean(wallet && recipient && amountValue > 0 && amountValue <= wallet.balance);

  if (!wallet) {
    return <div className="empty-state panel"><strong>Chưa có ví nguồn</strong>Hãy đăng ký tài khoản demo để bắt đầu chuyển tiền.</div>;
  }

  const handleReview = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!recipient) {
      setError('Hiện chưa có ví demo phù hợp để nhận tiền.');
      return;
    }
    if (!canTransfer) {
      setError('Nhập số tiền hợp lệ trong giới hạn số dư khả dụng.');
      return;
    }
    setIdempotencyKey(crypto.randomUUID());
    setStep('confirm');
  };

  const handleConfirm = () => {
    if (!recipient || !idempotencyKey) {
      setError('Không thể xác nhận giao dịch. Hãy quay lại và thử lại.');
      setStep('form');
      return;
    }
    const result = executeTransfer({
      senderWalletId: wallet.walletId,
      receiverWalletNumber: recipient.walletNumber,
      amount: amountValue,
      description,
      idempotencyKey,
    });
    if (!result.ok || !result.transaction) {
      setError(result.error ?? 'Không thể hoàn tất giao dịch demo.');
      setStep('form');
      return;
    }
    setTransaction(result.transaction);
    setStep('success');
  };

  const resetTransfer = () => {
    setAmount('');
    setDescription('');
    setError('');
    setTransaction(null);
    setIdempotencyKey('');
    setStep('form');
  };

  if (step === 'success' && transaction && recipient) {
    const isFlagged = transaction.status === 'FLAGGED';
    return (
      <div className="page-stack" style={{ maxWidth: 760, margin: '0 auto' }}>
        <div className="page-heading">
          <div>
            <h1 className="page-title">{isFlagged ? 'Giao dịch đang được xác minh' : 'Đã hoàn tất chuyển tiền'}</h1>
            <p className="page-subtitle">
              {isFlagged
                ? 'AI đã giữ giao dịch để quản trị viên kiểm tra trước khi giải ngân.'
                : 'Giao dịch demo đã được ghi nhận vào dữ liệu cục bộ.'}
            </p>
          </div>
          <span className={`status-pill ${isFlagged ? 'status-warning' : 'status-success'}`}>
            {isFlagged ? 'Cần kiểm tra' : <><Check size={12} /> Thành công</>}
          </span>
        </div>

        <section className="panel panel-pad">
          <div className="clearing-flow" aria-label="Luồng xác minh và ghi sổ">
            <div className="flow-node completed"><strong>Ví nguồn</strong><span>{wallet.walletNumber}</span></div>
            <div className="flow-connector" />
            <div className={`flow-node ai completed`}><strong>AI Fraud Check</strong><span>{transaction.fraudRiskLevel} · {Math.round((transaction.fraudScore ?? 0) * 100)} điểm</span></div>
            <div className="flow-connector" />
            <div className={`flow-node completed`}><strong>{isFlagged ? 'Tạm giữ' : 'Double-entry ledger'}</strong><span>{isFlagged ? 'Chờ quản trị viên' : 'Debit = Credit'}</span></div>
          </div>
          <dl style={{ display: 'grid', gap: 13, margin: '24px 0 0' }}>
            <DetailRow label="Người nhận" value={recipient.ownerName ?? recipient.walletNumber} />
            <DetailRow label="Ví nhận" value={recipient.walletNumber} mono />
            <DetailRow label="Số tiền" value={`−${formatVND(transaction.amount)}`} mono />
            <DetailRow label="Mã tham chiếu" value={transaction.reference} mono />
          </dl>
          <div className="form-actions" style={{ marginTop: 24 }}>
            <Link to={`/transactions/${transaction.transactionId}`} className="btn btn-secondary">Xem giao dịch <ArrowRight size={14} /></Link>
            <Button type="button" onClick={resetTransfer}>Chuyển khoản khác</Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">{step === 'confirm' ? 'Xác nhận giao dịch' : 'Chuyển tiền'}</h1>
          <p className="page-subtitle">Chuyển tiền giữa các ví demo. Kiểm tra AI và sổ cái chạy hoàn toàn bằng mock data.</p>
        </div>
        <span className="status-pill status-success"><ShieldCheck size={12} /> AI Risk Guard bật</span>
      </div>

      <div className="dashboard-grid">
        <section className="panel panel-pad">
          {step === 'form' ? (
            <form onSubmit={handleReview} className="form-grid">
              <div>
                <h2 className="section-title">Chọn ví nhận</h2>
                <p className="section-note">Các ví đang hoạt động trong dữ liệu thử nghiệm.</p>
              </div>
              {recipients.length ? (
                <div className="form-grid" style={{ gap: 8 }}>
                  {recipients.map((item) => (
                    <button
                      type="button"
                      key={item.walletId}
                      aria-pressed={recipientId === item.walletId}
                      className="recipient-option"
                      onClick={() => setRecipientId(item.walletId)}
                    >
                      <span className="transaction-icon"><Wallet size={16} /></span>
                      <span className="transaction-copy">
                        <strong>{item.ownerName ?? 'Ví SmartBank'}</strong>
                        <span className="mono">{item.walletNumber}</span>
                      </span>
                      <span className="recipient-bank">{item.status}</span>
                      {recipientId === item.walletId && <Check size={16} className="recipient-check" />}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty-state">Chưa có ví nhận khả dụng.</div>
              )}
              <Input
                label="Số tiền chuyển (₫)"
                inputMode="numeric"
                placeholder="Nhập số tiền"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
              />
              <Input
                label="Nội dung chuyển khoản"
                placeholder="Ví dụ: Chia tiền ăn trưa"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
              <div className="balance-line">
                <span>Số dư khả dụng</span>
                <strong className="mono">{formatVND(wallet.balance)}</strong>
              </div>
              {error && <p className="field-error" role="alert"><CircleAlert size={13} /> {error}</p>}
              <Button type="submit" size="lg" disabled={!canTransfer}>
                Kiểm tra giao dịch <ArrowRight size={15} />
              </Button>
            </form>
          ) : (
            <div className="form-grid">
              <div>
                <h2 className="section-title">Kiểm tra trước khi gửi</h2>
                <p className="section-note">Giao dịch sẽ được đánh giá rủi ro và ghi sổ bằng dữ liệu demo.</p>
              </div>
              <div className="confirm-amount">
                <span>Số tiền chuyển</span>
                <strong className="mono">−{formatVND(amountValue)}</strong>
              </div>
              {recipient && (
                <dl className="confirm-details">
                  <DetailRow label="Người nhận" value={recipient.ownerName ?? recipient.walletNumber} />
                  <DetailRow label="Ví nhận" value={recipient.walletNumber} mono />
                  <DetailRow label="Nội dung" value={description.trim() || 'Chuyển tiền SmartBank'} />
                  <DetailRow label="Phí giao dịch" value={formatVND(0)} mono />
                </dl>
              )}
              <div className="clearing-flow" aria-label="Các bước kiểm soát giao dịch">
                <div className="flow-node"><strong>Ví nguồn</strong><span>{wallet.walletNumber}</span></div>
                <div className="flow-connector" />
                <div className="flow-node ai"><strong>AI Fraud Check</strong><span>Đánh giá rủi ro</span></div>
                <div className="flow-connector" />
                <div className="flow-node"><strong>Ledger</strong><span>Debit = Credit</span></div>
              </div>
              {error && <p className="field-error" role="alert">{error}</p>}
              <div className="form-actions">
                <Button type="button" variant="secondary" onClick={() => { setStep('form'); setError(''); }}><ArrowLeft size={14} /> Chỉnh sửa</Button>
                <Button type="button" size="lg" onClick={handleConfirm}>Xác nhận chuyển <ArrowRight size={15} /></Button>
              </div>
            </div>
          )}
        </section>

        <aside className="dashboard-aside">
          <section className="panel panel-pad">
            <h2 className="section-title">Kiểm soát giao dịch</h2>
            <p className="section-note">Luồng xử lý minh bạch cho từng giao dịch.</p>
            <div className="verification-list">
              <div><span className="verification-mark"><Check size={13} /></span><span><strong>Kiểm tra số dư</strong><small>Ví nguồn phải đủ tiền và đang hoạt động.</small></span></div>
              <div><span className="verification-mark"><Check size={13} /></span><span><strong>Đánh giá rủi ro AI</strong><small>Giao dịch lớn có thể được giữ để rà soát.</small></span></div>
              <div><span className="verification-mark"><Check size={13} /></span><span><strong>Double-entry ledger</strong><small>Bút toán debit và credit được ghi cân bằng.</small></span></div>
            </div>
          </section>
          <div className="demo-banner"><ShieldCheck size={15} /><span>Thao tác chỉ cập nhật dữ liệu mock. Không có yêu cầu nào được gửi tới backend hoặc ngân hàng.</span></div>
        </aside>
      </div>
    </div>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd className={mono ? 'mono' : ''}>{value}</dd>
    </div>
  );
}
