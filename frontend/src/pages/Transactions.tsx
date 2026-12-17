import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Search } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import type { TransactionResponse } from '@/types/api';
import { formatVND } from '@/utils/currency';
import { formatDate } from '@/utils/format';

const filters = [
  { label: 'Tất cả', value: 'ALL' },
  { label: 'Hoàn tất', value: 'SUCCESS' },
  { label: 'Đang xử lý', value: 'PENDING' },
  { label: 'Cần kiểm tra', value: 'FLAGGED' },
  { label: 'Thất bại', value: 'FAILED' },
];

export function Transactions() {
  const { user } = useAuthStore();
  const { wallets, transactions } = useMockDataStore();
  const wallet = wallets.find((item) => item.userId === user?.id) ?? wallets[0];
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const filteredTransactions = useMemo(() => transactions.filter((transaction) => {
    const belongsToWallet = !wallet || transaction.senderWalletNumber === wallet.walletNumber || transaction.receiverWalletNumber === wallet.walletNumber;
    const matchesStatus = filter === 'ALL' || transaction.status === filter;
    const query = search.trim().toLocaleLowerCase('vi');
    const searchable = [
      transaction.reference,
      transaction.transactionId,
      transaction.description,
      transaction.senderName,
      transaction.receiverName,
      transaction.senderWalletNumber,
      transaction.receiverWalletNumber,
    ].filter(Boolean).join(' ').toLocaleLowerCase('vi');
    return belongsToWallet && matchesStatus && (!query || searchable.includes(query));
  }), [filter, search, transactions, wallet]);

  const getAmount = (transaction: TransactionResponse) => {
    if (transaction.type === 'DEPOSIT' || transaction.receiverWalletNumber === wallet?.walletNumber) return transaction.amount;
    return -transaction.amount;
  };

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Lịch sử giao dịch</h1>
          <p className="page-subtitle">Theo dõi các khoản thu chi và trạng thái xử lý trong ví demo.</p>
        </div>
        <label className="search-control">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Tìm giao dịch"
            placeholder="Tìm tên, nội dung, mã..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>

      <nav className="filter-list" aria-label="Lọc giao dịch">
        {filters.map((item) => (
          <button
            type="button"
            key={item.value}
            aria-pressed={filter === item.value}
            className={`filter-chip${filter === item.value ? ' selected' : ''}`}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="section-title">Tất cả giao dịch</h2>
            <p className="section-note">{filteredTransactions.length} kết quả · Dữ liệu mock lưu trong trình duyệt</p>
          </div>
          <span className="status-pill status-neutral">VND</span>
        </div>
        {filteredTransactions.length ? (
          <div className="transaction-list">
            {filteredTransactions.map((transaction) => {
              const amount = getAmount(transaction);
              return (
                <Link
                  key={transaction.transactionId}
                  to={`/transactions/${transaction.transactionId}`}
                  className="transaction-row"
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
                    <strong className={amount >= 0 ? 'amount-in' : 'amount-out'}>{amount > 0 ? '+' : ''}{formatVND(amount)}</strong>
                    <span className={`status-pill ${statusClass(transaction.status)}`}>{statusLabel(transaction.status)}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <strong>Không tìm thấy giao dịch</strong>
            Thử đổi bộ lọc hoặc từ khóa tìm kiếm.
          </div>
        )}
      </section>
    </div>
  );
}

export function statusClass(status: string) {
  if (status === 'SUCCESS') return 'status-success';
  if (status === 'FLAGGED' || status === 'FAILED') return 'status-danger';
  return 'status-warning';
}

export function statusLabel(status: string) {
  return ({
    SUCCESS: 'Hoàn tất',
    PENDING: 'Đang xử lý',
    FLAGGED: 'Cần kiểm tra',
    FAILED: 'Thất bại',
    CANCELLED: 'Đã hủy',
  } as Record<string, string>)[status] ?? status;
}
