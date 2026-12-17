import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  BookOpenCheck,
  CircleCheck,
  CirclePause,
  FileClock,
  Search,
  ShieldAlert,
  Users,
  Wallet as WalletIcon,
} from 'lucide-react';
import type { AdminUserItem, AuditLogItem, TransactionResponse, WalletResponse } from '@/types/api';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import { formatVND } from '@/utils/currency';
import { formatDate } from '@/utils/format';

const transactionStatuses = ['ALL', 'SUCCESS', 'PENDING', 'FLAGGED', 'FAILED', 'CANCELLED'] as const;

export function AdminDashboard() {
  const { users, wallets, transactions, fraudAlerts, auditLogs } = useMockDataStore();
  const pendingAlerts = fraudAlerts.filter((alert) => alert.status === 'PENDING').length;
  const activeUsers = users.filter((user) => user.status === 'ACTIVE').length;
  const activeWallets = wallets.filter((wallet) => wallet.status === 'ACTIVE').length;
  const settledVolume = transactions
    .filter((transaction) => transaction.status === 'SUCCESS')
    .reduce((total, transaction) => total + transaction.amount, 0);

  const shortcuts = [
    { to: '/admin/fraud-alerts', label: 'Cảnh báo gian lận', value: `${pendingAlerts} chờ xử lý`, icon: ShieldAlert },
    { to: '/admin/transactions', label: 'Giao dịch & đối soát', value: `${transactions.length} giao dịch`, icon: ArrowRightLeft },
    { to: '/admin/users', label: 'Tài khoản người dùng', value: `${activeUsers}/${users.length} đang hoạt động`, icon: Users },
    { to: '/admin/wallets', label: 'Ví điện tử', value: `${activeWallets}/${wallets.length} đang hoạt động`, icon: WalletIcon },
    { to: '/admin/audit-logs', label: 'Nhật ký quản trị', value: `${auditLogs.length} bản ghi`, icon: FileClock },
  ];

  return (
    <div className="page-stack admin-overview">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Tổng quan vận hành</h1>
          <p className="page-subtitle">Theo dõi trạng thái tài khoản, ví, giao dịch và các quyết định rủi ro trên dữ liệu demo.</p>
        </div>
        <span className="status-pill status-danger"><ShieldAlert size={12} /> Admin Risk Console</span>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-label">Cảnh báo chờ xử lý</span>
          <strong className="stat-value">{pendingAlerts}</strong>
          <span className="stat-detail">Cần xem xét bởi quản trị viên</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Tài khoản hoạt động</span>
          <strong className="stat-value">{activeUsers}</strong>
          <span className="stat-detail">Trên tổng số {users.length} tài khoản demo</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Ví đang hoạt động</span>
          <strong className="stat-value">{activeWallets}</strong>
          <span className="stat-detail">Trên tổng số {wallets.length} ví demo</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Tổng giá trị giao dịch thành công</span>
          <strong className="stat-value">{formatVND(settledVolume)}</strong>
          <span className="stat-detail">Dữ liệu mock · không phải tiền thật</span>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="section-title">Khu vực quản trị</h2>
            <p className="section-note">Mở nhanh các màn hình vận hành và kiểm soát.</p>
          </div>
        </div>
        <div className="admin-shortcuts">
          {shortcuts.map(({ to, label, value, icon: Icon }) => (
            <Link key={to} to={to} className="admin-shortcut">
              <span className="admin-shortcut-icon"><Icon size={17} /></span>
              <span className="admin-shortcut-copy"><strong>{label}</strong><small>{value}</small></span>
              <ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="section-title">Hoạt động quản trị gần đây</h2>
            <p className="section-note">Các quyết định mới nhất được ghi nhận trong audit log.</p>
          </div>
          <Link className="inline-link" to="/admin/audit-logs">Xem nhật ký</Link>
        </div>
        {auditLogs.length ? (
          <div className="admin-activity-list">
            {auditLogs.slice(0, 4).map((log) => (
              <div className="admin-activity-row" key={log.id}>
                <span className="admin-activity-icon"><BookOpenCheck size={15} /></span>
                <span className="admin-activity-copy">
                  <strong>{actionLabel(log.action)}</strong>
                  <small>{log.actorName} · {log.resourceType} · {log.resourceId}</small>
                </span>
                <time>{formatDate(log.createdAt)}</time>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">Chưa có hoạt động quản trị được ghi nhận.</div>
        )}
      </section>
    </div>
  );
}

export function AdminUsers() {
  const { user } = useAuthStore();
  const { users, toggleUserStatus } = useMockDataStore();
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState('');
  const filteredUsers = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return users.filter((item) =>
      !term || [item.fullName, item.email, item.userId, item.walletNumber].some((value) => value.toLocaleLowerCase().includes(term)),
    );
  }, [query, users]);

  const handleToggle = (target: AdminUserItem) => {
    if (target.role === 'ADMIN') return;
    const action = target.status === 'ACTIVE' ? 'suspend' : 'activate';
    toggleUserStatus(target.userId, action, user?.fullName ?? 'Admin User');
    setFeedback(action === 'suspend'
      ? `Đã tạm khóa tài khoản ${target.fullName}. Thay đổi đã được ghi vào audit log.`
      : `Đã mở khóa tài khoản ${target.fullName}. Thay đổi đã được ghi vào audit log.`);
  };

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Quản lý tài khoản người dùng</h1>
          <p className="page-subtitle">Tra cứu tài khoản demo, trạng thái và ví liên kết. Thao tác khóa/mở khóa được ghi vào audit log.</p>
        </div>
        <span className="status-pill status-neutral"><Users size={12} /> {users.length} tài khoản</span>
      </div>
      {feedback && <div className="demo-banner" role="status"><CircleCheck size={15} /><span>{feedback}</span></div>}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="section-title">Danh sách tài khoản</h2>
            <p className="section-note">{filteredUsers.length} kết quả · Dữ liệu mock</p>
          </div>
          <label className="search-control">
            <Search size={15} />
            <input aria-label="Tìm tài khoản" placeholder="Tên, email, mã hoặc số ví" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>
        {filteredUsers.length ? (
          <div className="table-scroll">
            <table className="data-table admin-responsive-table">
              <thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Ví liên kết</th><th>Số dư</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {filteredUsers.map((item) => (
                  <tr key={item.userId}>
                    <td data-label="Tài khoản"><strong>{item.fullName}</strong><span className="table-subline">{item.email} · {item.userId}</span></td>
                    <td data-label="Vai trò">{item.role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng'}</td>
                    <td data-label="Ví liên kết" className="mono">{item.walletNumber || '—'}</td>
                    <td data-label="Số dư" className="mono">{item.role === 'ADMIN' ? '—' : formatVND(item.walletBalance)}</td>
                    <td data-label="Trạng thái"><StatusPill active={item.status === 'ACTIVE'} /></td>
                    <td data-label="Thao tác">
                      {item.role === 'ADMIN'
                        ? <span className="table-subline">Không áp dụng</span>
                        : <button type="button" className={`btn btn-sm ${item.status === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'}`} onClick={() => handleToggle(item)}>
                            {item.status === 'ACTIVE' ? <><CirclePause size={13} /> Tạm khóa</> : <><CircleCheck size={13} /> Mở khóa</>}
                          </button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state"><strong>Không tìm thấy tài khoản</strong>Thử tìm theo tên, email, mã tài khoản hoặc số ví.</div>}
      </section>
    </div>
  );
}

export function AdminWallets() {
  const { user } = useAuthStore();
  const { wallets, toggleWalletStatus } = useMockDataStore();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState('');
  const selectedWallet = wallets.find((wallet) => wallet.walletId === selectedId);
  const filteredWallets = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return wallets.filter((wallet) =>
      !term || [wallet.walletNumber, wallet.ownerName ?? '', wallet.walletId].some((value) => value.toLocaleLowerCase().includes(term)),
    );
  }, [query, wallets]);

  const handleLock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedWallet || selectedWallet.status !== 'ACTIVE' || !reason.trim()) return;
    toggleWalletStatus(selectedWallet.walletId, 'lock', reason.trim(), user?.fullName ?? 'Admin User');
    setFeedback(`Đã tạm khóa ví ${selectedWallet.walletNumber}. Thay đổi đã được ghi vào audit log.`);
    setSelectedId('');
    setReason('');
  };

  const handleUnlock = (wallet: WalletResponse) => {
    toggleWalletStatus(wallet.walletId, 'unlock', 'Mở khóa theo quyết định quản trị viên.', user?.fullName ?? 'Admin User');
    setFeedback(`Đã mở khóa ví ${wallet.walletNumber}. Thay đổi đã được ghi vào audit log.`);
  };

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Quản lý ví điện tử VND</h1>
          <p className="page-subtitle">Tra cứu số dư và trạng thái ví demo. Khóa ví yêu cầu lý do và được ghi vào audit log.</p>
        </div>
        <span className="status-pill status-neutral"><WalletIcon size={12} /> {wallets.length} ví</span>
      </div>
      {feedback && <div className="demo-banner" role="status"><CircleCheck size={15} /><span>{feedback}</span></div>}
      <section className="panel">
        <div className="panel-head">
          <div><h2 className="section-title">Danh sách ví</h2><p className="section-note">{filteredWallets.length} kết quả · Dữ liệu mock</p></div>
          <label className="search-control"><Search size={15} /><input aria-label="Tìm ví" placeholder="Chủ ví, mã ví hoặc số ví" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        </div>
        {filteredWallets.length ? (
          <div className="table-scroll">
            <table className="data-table admin-responsive-table">
              <thead><tr><th>Số ví</th><th>Chủ ví</th><th>Số dư</th><th>Trạng thái</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead>
              <tbody>
                {filteredWallets.map((wallet) => (
                  <tr key={wallet.walletId}>
                    <td data-label="Số ví" className="mono"><strong>{wallet.walletNumber}</strong><span className="table-subline">{wallet.walletId}</span></td>
                    <td data-label="Chủ ví">{wallet.ownerName ?? 'Chưa xác định'}</td>
                    <td data-label="Số dư" className="mono">{formatVND(wallet.balance)}</td>
                    <td data-label="Trạng thái"><WalletStatusPill status={wallet.status} /></td>
                    <td data-label="Ngày tạo">{formatDate(wallet.createdAt)}</td>
                    <td data-label="Thao tác">
                      {wallet.status === 'ACTIVE'
                        ? <button type="button" className="btn btn-danger btn-sm" onClick={() => { setSelectedId(wallet.walletId); setReason(''); setFeedback(''); }}><CirclePause size={13} /> Tạm khóa</button>
                        : wallet.status === 'SUSPENDED'
                          ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleUnlock(wallet)}><CircleCheck size={13} /> Mở khóa</button>
                          : <span className="table-subline">Đã đóng</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state"><strong>Không tìm thấy ví</strong>Thử tìm theo chủ ví hoặc mã ví.</div>}
      </section>
      {selectedWallet && (
        <section className="panel panel-pad">
          <form className="form-grid" onSubmit={handleLock}>
            <div>
              <h2 className="section-title">Xác nhận khóa ví {selectedWallet.walletNumber}</h2>
              <p className="section-note">Ví của {selectedWallet.ownerName ?? 'khách hàng'} sẽ chuyển sang trạng thái tạm khóa.</p>
            </div>
            <label className="field">
              <span className="field-label">Lý do khóa ví</span>
              <input className="field-control" required value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Nhập lý do để lưu trong audit log" />
            </label>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedId('')}>Hủy</button>
              <button type="submit" className="btn btn-danger"><CirclePause size={14} /> Xác nhận khóa ví</button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

export function AdminTransactions() {
  const { transactions } = useMockDataStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof transactionStatuses)[number]>('ALL');
  const [selectedId, setSelectedId] = useState('');
  const filteredTransactions = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return [...transactions]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((transaction) =>
        (statusFilter === 'ALL' || transaction.status === statusFilter) &&
        (!term || [
          transaction.reference,
          transaction.description,
          transaction.senderName ?? '',
          transaction.receiverName ?? '',
          transaction.senderWalletNumber ?? '',
          transaction.receiverWalletNumber ?? '',
        ].some((value) => value.toLocaleLowerCase().includes(term))),
      );
  }, [query, statusFilter, transactions]);
  const selected = filteredTransactions.find((transaction) => transaction.transactionId === selectedId) ?? filteredTransactions[0];
  const successfulCount = transactions.filter((transaction) => transaction.status === 'SUCCESS').length;
  const flaggedCount = transactions.filter((transaction) => transaction.status === 'FLAGGED').length;

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><h1 className="page-title">Giao dịch & đối soát Ledger</h1><p className="page-subtitle">Tra cứu giao dịch demo và kiểm tra các bút toán ghi sổ kép.</p></div>
        <span className="status-pill status-neutral">{transactions.length} giao dịch</span>
      </div>
      <div className="stat-grid">
        <div className="stat-tile"><span className="stat-label">Tổng giao dịch</span><strong className="stat-value">{transactions.length}</strong><span className="stat-detail">Trong dữ liệu demo hiện tại</span></div>
        <div className="stat-tile"><span className="stat-label">Thành công</span><strong className="stat-value">{successfulCount}</strong><span className="stat-detail">Đã ghi nhận trạng thái hoàn tất</span></div>
        <div className="stat-tile"><span className="stat-label">Chờ kiểm tra rủi ro</span><strong className="stat-value">{flaggedCount}</strong><span className="stat-detail">Liên kết với hàng đợi cảnh báo</span></div>
        <div className="stat-tile"><span className="stat-label">Đối soát sổ cái</span><strong className="stat-value">Double-entry</strong><span className="stat-detail">Debit = Credit trên các bút toán</span></div>
      </div>
      <div className="filter-list" aria-label="Lọc trạng thái giao dịch">
        {transactionStatuses.map((status) => (
          <button type="button" className={`filter-chip${statusFilter === status ? ' selected' : ''}`} aria-pressed={statusFilter === status} key={status} onClick={() => setStatusFilter(status)}>
            {transactionStatusLabel(status)}
          </button>
        ))}
      </div>
      <label className="search-control"><Search size={15} /><input aria-label="Tìm giao dịch" placeholder="Mã, mô tả, người gửi hoặc người nhận" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="admin-alert-grid">
        <section className="panel">
          <div className="panel-head"><div><h2 className="section-title">Danh sách giao dịch</h2><p className="section-note">{filteredTransactions.length} kết quả · Dữ liệu mock</p></div></div>
          {filteredTransactions.length ? (
            <div className="table-scroll">
              <table className="data-table admin-transactions-table">
                <thead><tr><th>Mã / Thời điểm</th><th>Loại / Mô tả</th><th>Người gửi → nhận</th><th>Số tiền</th><th>Trạng thái</th><th>Ledger</th></tr></thead>
                <tbody>
                  {filteredTransactions.map((transaction) => (
                    <tr className={`alert-table-row${selected?.transactionId === transaction.transactionId ? ' selected' : ''}`} key={transaction.transactionId}>
                      <td data-label="Mã / Thời điểm"><strong className="mono">{transaction.reference}</strong><span className="table-subline">{formatDate(transaction.createdAt)}</span></td>
                      <td data-label="Loại / Mô tả">{transactionTypeLabel(transaction.type)}<span className="table-subline">{transaction.description}</span></td>
                      <td data-label="Người gửi → nhận">{transaction.senderName ?? '—'}<span className="table-subline">{transaction.receiverName ?? '—'}</span></td>
                      <td data-label="Số tiền" className="mono">{formatVND(transaction.amount)}</td>
                      <td data-label="Trạng thái"><span className={`status-pill ${transaction.status === 'SUCCESS' ? 'status-success' : transaction.status === 'FLAGGED' || transaction.status === 'PENDING' ? 'status-warning' : 'status-neutral'}`}>{transactionStatusLabel(transaction.status)}</span></td>
                      <td data-label="Ledger"><button type="button" className="alert-select-button" aria-pressed={selected?.transactionId === transaction.transactionId} onClick={() => setSelectedId(transaction.transactionId)}>{transaction.ledgerEntries?.length ?? 0} bút toán · Xem</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-state"><strong>Không tìm thấy giao dịch</strong>Thử đổi bộ lọc hoặc từ khóa tìm kiếm.</div>}
        </section>
        <aside className="panel panel-pad alert-detail">
          {selected ? <TransactionLedger transaction={selected} /> : <div className="empty-state">Chọn giao dịch để xem chi tiết đối soát.</div>}
        </aside>
      </div>
    </div>
  );
}

export function AdminAuditLogs() {
  const { auditLogs } = useMockDataStore();
  const [query, setQuery] = useState('');
  const filteredLogs = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return [...auditLogs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((log) => !term || [
        log.actorName,
        log.action,
        log.resourceType,
        log.resourceId,
        log.details,
      ].some((value) => value.toLocaleLowerCase().includes(term)));
  }, [auditLogs, query]);

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><h1 className="page-title">Nhật ký quản trị</h1><p className="page-subtitle">Lịch sử quyết định cảnh báo và thay đổi trạng thái tài khoản, ví.</p></div>
        <span className="status-pill status-neutral"><FileClock size={12} /> {auditLogs.length} bản ghi</span>
      </div>
      <section className="panel">
        <div className="panel-head">
          <div><h2 className="section-title">Audit log</h2><p className="section-note">{filteredLogs.length} kết quả · Nhật ký dữ liệu mock</p></div>
          <label className="search-control"><Search size={15} /><input aria-label="Tìm nhật ký quản trị" placeholder="Người thao tác, hành động hoặc mã đối tượng" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        </div>
        {filteredLogs.length ? (
          <div className="table-scroll">
            <table className="data-table admin-responsive-table">
              <thead><tr><th>Thời điểm</th><th>Người thao tác</th><th>Hành động</th><th>Đối tượng</th><th>Chi tiết</th><th>Thay đổi</th></tr></thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <tr key={log.id}>
                    <td data-label="Thời điểm">{formatDate(log.createdAt)}<span className="table-subline mono">{log.id}</span></td>
                    <td data-label="Người thao tác">{log.actorName}</td>
                    <td data-label="Hành động"><strong>{actionLabel(log.action)}</strong><span className="table-subline mono">{log.action}</span></td>
                    <td data-label="Đối tượng">{log.resourceType}<span className="table-subline mono">{log.resourceId}</span></td>
                    <td data-label="Chi tiết">{log.details}</td>
                    <td data-label="Thay đổi"><AuditValues log={log} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state"><strong>Không tìm thấy nhật ký</strong>Thử tìm theo hành động, người thao tác hoặc mã đối tượng.</div>}
      </section>
    </div>
  );
}

function TransactionLedger({ transaction }: { transaction: TransactionResponse }) {
  const debits = transaction.ledgerEntries?.filter((entry) => entry.entryType === 'DEBIT').reduce((sum, entry) => sum + entry.amount, 0) ?? 0;
  const credits = transaction.ledgerEntries?.filter((entry) => entry.entryType === 'CREDIT').reduce((sum, entry) => sum + entry.amount, 0) ?? 0;
  const isBalanced = transaction.ledgerEntries?.length ? debits === credits : undefined;

  return (
    <>
      <div className="admin-ledger-heading">
        <div><h2 className="section-title">Chi tiết đối soát</h2><p className="section-note mono">{transaction.reference}</p></div>
        <span className={`status-pill ${isBalanced === undefined ? 'status-neutral' : isBalanced ? 'status-success' : 'status-danger'}`}>
          {isBalanced === undefined ? 'Chưa có bút toán' : isBalanced ? <><CircleCheck size={12} /> Cân bằng</> : 'Chênh lệch'}
        </span>
      </div>
      <div className="alert-amount"><span>{transaction.description}</span><strong className="mono">{formatVND(transaction.amount)}</strong></div>
      <div className="admin-ledger-summary">
        <span>Debit <strong className="mono">{formatVND(debits)}</strong></span>
        <span>Credit <strong className="mono">{formatVND(credits)}</strong></span>
      </div>
      {transaction.ledgerEntries?.length ? (
        <div className="admin-ledger-entries">
          {transaction.ledgerEntries.map((entry) => (
            <div className="admin-ledger-entry" key={entry.entryId}>
              <span className={`ledger-entry-icon ${entry.entryType === 'DEBIT' ? 'debit' : 'credit'}`}>
                {entry.entryType === 'DEBIT' ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}
              </span>
              <span><strong>{entry.accountName}</strong><small>{entry.entryType} · {entry.entryId}</small></span>
              <strong className="mono">{formatVND(entry.amount)}</strong>
            </div>
          ))}
        </div>
      ) : <div className="empty-state">Giao dịch này chưa có bút toán ledger trong dữ liệu demo.</div>}
      <p className="section-note">Trạng thái: {transactionStatusLabel(transaction.status)} · {formatDate(transaction.createdAt)}</p>
    </>
  );
}

function AuditValues({ log }: { log: AuditLogItem }) {
  if (!log.oldValue && !log.newValue) return <span className="table-subline">Không có dữ liệu so sánh</span>;
  return (
    <details className="audit-values">
      <summary>Xem thay đổi</summary>
      <div><strong>Trước</strong><pre>{log.oldValue ? JSON.stringify(log.oldValue, null, 2) : '—'}</pre></div>
      <div><strong>Sau</strong><pre>{log.newValue ? JSON.stringify(log.newValue, null, 2) : '—'}</pre></div>
    </details>
  );
}

function StatusPill({ active }: { active: boolean }) {
  return <span className={`status-pill ${active ? 'status-success' : 'status-danger'}`}>{active ? 'Đang hoạt động' : 'Tạm khóa'}</span>;
}

function WalletStatusPill({ status }: { status: WalletResponse['status'] }) {
  const label = status === 'ACTIVE' ? 'Đang hoạt động' : status === 'SUSPENDED' ? 'Tạm khóa' : 'Đã đóng';
  const className = status === 'ACTIVE' ? 'status-success' : status === 'SUSPENDED' ? 'status-danger' : 'status-neutral';
  return <span className={`status-pill ${className}`}>{label}</span>;
}

function transactionTypeLabel(type: TransactionResponse['type']) {
  return ({ TRANSFER: 'Chuyển tiền', DEPOSIT: 'Nạp tiền', WITHDRAWAL: 'Rút tiền' })[type];
}

function transactionStatusLabel(status: string) {
  return ({
    ALL: 'Tất cả',
    SUCCESS: 'Thành công',
    PENDING: 'Đang xử lý',
    FLAGGED: 'Chờ kiểm tra',
    FAILED: 'Thất bại',
    CANCELLED: 'Đã hủy',
  } as Record<string, string>)[status] ?? status;
}

function actionLabel(action: string) {
  return ({
    REVIEW_FRAUD_ALERT: 'Xem xét cảnh báo gian lận',
    SUSPEND_USER: 'Tạm khóa tài khoản',
    ACTIVATE_USER: 'Mở khóa tài khoản',
    LOCK_WALLET: 'Tạm khóa ví',
    UNLOCK_WALLET: 'Mở khóa ví',
  } as Record<string, string>)[action] ?? action;
}
