import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Check, CircleAlert, CreditCard, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import { formatVND } from '@/utils/currency';
import { formatDate } from '@/utils/format';

type WalletAction = 'deposit' | 'withdraw';

export function Wallet() {
  const { user } = useAuthStore();
  const { wallets, transactions, executeDeposit, executeWithdraw } = useMockDataStore();
  const wallet = wallets.find((item) => item.userId === user?.id) ?? wallets[0];
  const [action, setAction] = useState<WalletAction>('deposit');
  const [amount, setAmount] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankCode, setBankCode] = useState('VCB');
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);

  const walletTransactions = useMemo(() => transactions.filter((transaction) =>
    transaction.senderWalletNumber === wallet?.walletNumber ||
    transaction.receiverWalletNumber === wallet?.walletNumber,
  ).slice(0, 5), [transactions, wallet?.walletNumber]);

  if (!wallet) {
    return <div className="empty-state panel"><strong>Chưa có ví demo</strong>Hãy đăng ký tài khoản để tạo ví thử nghiệm.</div>;
  }

  const amountValue = Number(amount.replace(/[^\d]/g, ''));
  const minimum = action === 'deposit' ? 10000 : 50000;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setMessageIsError(false);
    const result = action === 'deposit'
      ? executeDeposit(wallet.walletId, amountValue)
      : executeWithdraw(wallet.walletId, amountValue, bankAccount, bankCode);

    if (!result.ok) {
      setMessage(result.error ?? 'Không thể thực hiện thao tác trên ví.');
      setMessageIsError(true);
      return;
    }

    setAmount('');
    setBankAccount('');
    setMessage(action === 'deposit'
      ? 'Nạp tiền demo thành công. Số dư và lịch sử giao dịch đã được cập nhật.'
      : 'Yêu cầu rút tiền demo thành công. Số dư và lịch sử giao dịch đã được cập nhật.');
  };

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Ví điện tử</h1>
          <p className="page-subtitle">Quản lý số dư và thử nghiệm nạp, rút tiền bằng dữ liệu cục bộ.</p>
        </div>
        <span className="status-pill status-success"><ShieldCheck size={12} /> {wallet.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đang tạm khóa'}</span>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-main">
          <section className="wallet-card">
            <svg className="wallet-card-art" viewBox="0 0 360 300" fill="none" aria-hidden="true">
              <g stroke="white" strokeOpacity=".32" strokeWidth=".7">
                <ellipse cx="225" cy="145" rx="118" ry="118" />
                <ellipse cx="225" cy="145" rx="94" ry="94" />
                <ellipse cx="225" cy="145" rx="70" ry="70" />
                <path d="M92 145c45-75 88 75 133 0s88 75 133 0M110 128c45-75 88 75 133 0s88 75 133 0M110 162c45-75 88 75 133 0s88 75 133 0" />
              </g>
            </svg>
            <div className="wallet-meta"><span className="mono">{wallet.walletNumber}</span><span>VND · {wallet.status}</span></div>
            <p className="wallet-balance-label">Số dư ví chính</p>
            <p className="wallet-balance">{formatVND(wallet.balance)}</p>
            <div className="wallet-actions">
              <button type="button" className="wallet-action" onClick={() => setAction('deposit')}><ArrowDownLeft size={15} /> Nạp tiền</button>
              <button type="button" className="wallet-action" onClick={() => setAction('withdraw')}><ArrowUpRight size={15} /> Rút tiền</button>
              <Link to="/transfer" className="wallet-action"><CreditCard size={15} /> Chuyển tiền</Link>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="section-title">Hoạt động gần đây</h2>
                <p className="section-note">Lịch sử được đồng bộ với dữ liệu mock.</p>
              </div>
              <Link to="/transactions" className="inline-link">Mở lịch sử</Link>
            </div>
            {walletTransactions.length ? (
              <div className="transaction-list">
                {walletTransactions.map((transaction) => (
                  <Link key={transaction.transactionId} to={`/transactions/${transaction.transactionId}`} className="transaction-row">
                    <span className="transaction-main">
                      <span className="transaction-icon">
                        {transaction.type === 'DEPOSIT' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                      </span>
                      <span className="transaction-copy">
                        <strong>{transaction.description}</strong>
                        <span>{formatDate(transaction.createdAt)} · {transaction.reference}</span>
                      </span>
                    </span>
                    <span className="transaction-value">
                      <strong className={transaction.type === 'DEPOSIT' ? 'amount-in' : 'amount-out'}>
                        {transaction.type === 'DEPOSIT' ? '+' : '−'}{formatVND(transaction.amount)}
                      </strong>
                      <span className={`status-pill ${transaction.status === 'SUCCESS' ? 'status-success' : transaction.status === 'FLAGGED' ? 'status-danger' : 'status-warning'}`}>
                        {transaction.status === 'SUCCESS' ? 'Hoàn tất' : transaction.status === 'FLAGGED' ? 'Cần kiểm tra' : transaction.status}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : <div className="empty-state">Chưa có hoạt động nào.</div>}
          </section>
        </div>

        <section className="panel panel-pad">
          <div>
            <h2 className="section-title">{action === 'deposit' ? 'Nạp tiền vào ví' : 'Rút tiền về ngân hàng'}</h2>
            <p className="section-note">
              {action === 'deposit' ? 'Mô phỏng thanh toán qua VNPay Sandbox.' : 'Mô phỏng chuyển tiền về tài khoản ngân hàng.'}
            </p>
          </div>
          <div className="filter-list" style={{ margin: '18px 0' }} role="tablist" aria-label="Chọn thao tác ví">
            <button type="button" role="tab" aria-selected={action === 'deposit'} className={`filter-chip${action === 'deposit' ? ' selected' : ''}`} onClick={() => { setAction('deposit'); setMessage(''); }}>Nạp tiền</button>
            <button type="button" role="tab" aria-selected={action === 'withdraw'} className={`filter-chip${action === 'withdraw' ? ' selected' : ''}`} onClick={() => { setAction('withdraw'); setMessage(''); }}>Rút tiền</button>
          </div>
          <form onSubmit={handleSubmit} className="form-grid">
            <Input
              label={`Số tiền (tối thiểu ${formatVND(minimum)})`}
              type="text"
              inputMode="numeric"
              placeholder="Nhập số tiền"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
            {action === 'withdraw' && (
              <>
                <Input
                  label="Số tài khoản nhận"
                  inputMode="numeric"
                  placeholder="Nhập số tài khoản"
                  value={bankAccount}
                  onChange={(event) => setBankAccount(event.target.value)}
                  required
                />
                <label className="field">
                  <span className="field-label">Ngân hàng</span>
                  <select className="field-control" value={bankCode} onChange={(event) => setBankCode(event.target.value)}>
                    <option value="VCB">Vietcombank</option>
                    <option value="TCB">Techcombank</option>
                    <option value="BIDV">BIDV</option>
                  </select>
                </label>
              </>
            )}
            {message && (
              <div className={`demo-banner${messageIsError ? ' error' : ''}`} role={messageIsError ? 'alert' : 'status'}>
                {messageIsError ? <CircleAlert size={15} /> : <Check size={15} />}
                <span>{message}</span>
              </div>
            )}
            <Button type="submit" size="lg" disabled={amountValue < minimum || (action === 'withdraw' && amountValue > wallet.balance)}>
              {action === 'deposit' ? 'Nạp tiền demo' : 'Xác nhận rút tiền'}
            </Button>
          </form>
          <p className="section-note" style={{ marginTop: 16 }}>
            Thao tác chỉ cập nhật dữ liệu mock trên trình duyệt, không gửi yêu cầu ra ngân hàng.
          </p>
        </section>
      </div>
    </div>
  );
}
