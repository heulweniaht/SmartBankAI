import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  Check,
  CircleAlert,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/auth';
import { useMockDataStore } from '@/store/mockDataStore';
import { formatVND } from '@/utils/currency';
import { formatDate } from '@/utils/format';

const filters = [
  { label: 'Tất cả', value: 'ALL' },
  { label: 'Chờ xử lý', value: 'PENDING' },
  { label: 'Đã phê duyệt', value: 'APPROVED' },
  { label: 'Đã từ chối', value: 'REJECTED' },
];

export function AdminFraud() {
  const { user } = useAuthStore();
  const { fraudAlerts, reviewFraudAlert } = useMockDataStore();
  const [filter, setFilter] = useState('PENDING');
  const [selectedId, setSelectedId] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState('');

  const filteredAlerts = useMemo(
    () => fraudAlerts.filter((alert) => filter === 'ALL' || alert.status === filter),
    [filter, fraudAlerts],
  );
  const selectedAlert = filteredAlerts.find((alert) => alert.alertId === selectedId)
    ?? filteredAlerts[0];
  const pendingCount = fraudAlerts.filter((alert) => alert.status === 'PENDING').length;
  const highRiskCount = fraudAlerts.filter((alert) => alert.riskLevel === 'HIGH' && alert.status === 'PENDING').length;

  const handleReview = (decision: 'APPROVE' | 'REJECT') => {
    if (!selectedAlert || selectedAlert.status !== 'PENDING') return;
    reviewFraudAlert(selectedAlert.alertId, decision, notes.trim(), user?.fullName ?? 'Admin User');
    setFeedback(decision === 'APPROVE'
      ? 'Đã phê duyệt cảnh báo. Bản ghi và audit log demo đã được cập nhật.'
      : 'Đã từ chối cảnh báo. Bản ghi và audit log demo đã được cập nhật.');
    setNotes('');
  };

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Cảnh báo gian lận</h1>
          <p className="page-subtitle">Điều tra tín hiệu AI và ghi nhận quyết định trên dữ liệu thử nghiệm.</p>
        </div>
        <span className="status-pill status-danger"><ShieldAlert size={12} /> Admin Risk Console</span>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-label">Chờ xử lý</span>
          <strong className="stat-value">{pendingCount}</strong>
          <span className="stat-detail">Cảnh báo chưa có quyết định</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Rủi ro cao · chờ xử lý</span>
          <strong className="stat-value">{highRiskCount}</strong>
          <span className="stat-detail">Ưu tiên điều tra trước</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Đã phê duyệt</span>
          <strong className="stat-value">{fraudAlerts.filter((alert) => alert.status === 'APPROVED').length}</strong>
          <span className="stat-detail">Quyết định được ghi vào audit log</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Đã từ chối</span>
          <strong className="stat-value">{fraudAlerts.filter((alert) => alert.status === 'REJECTED').length}</strong>
          <span className="stat-detail">Giao dịch demo không được giải ngân</span>
        </div>
      </div>

      {feedback && (
        <div className="demo-banner" role="status"><Check size={15} /><span>{feedback}</span></div>
      )}

      <div className="filter-list" aria-label="Lọc trạng thái cảnh báo">
        {filters.map((item) => (
          <button
            type="button"
            key={item.value}
            className={`filter-chip${filter === item.value ? ' selected' : ''}`}
            aria-pressed={filter === item.value}
            onClick={() => { setFilter(item.value); setFeedback(''); }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="admin-alert-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="section-title">Hàng đợi điều tra</h2>
              <p className="section-note">{filteredAlerts.length} cảnh báo trong bộ lọc · Dữ liệu mock</p>
            </div>
            <span className="status-pill status-neutral">xgb-fraud-v1.2</span>
          </div>
          {filteredAlerts.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã / Thời điểm</th>
                    <th>Người gửi → nhận</th>
                    <th>Số tiền</th>
                    <th>Rủi ro AI</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAlerts.map((alert) => (
                    <tr
                      key={alert.alertId}
                      className={`alert-table-row${selectedAlert?.alertId === alert.alertId ? ' selected' : ''}`}
                    >
                      <td>
                        <button
                          type="button"
                          className="alert-select-button"
                          aria-pressed={selectedAlert?.alertId === alert.alertId}
                          onClick={() => { setSelectedId(alert.alertId); setFeedback(''); }}
                        >
                          <strong className="mono">{alert.transactionRef}</strong>
                          <span className="table-subline">{formatDate(alert.createdAt)}</span>
                        </button>
                      </td>
                      <td><strong>{alert.senderName}</strong><span className="table-subline">{alert.receiverName}</span></td>
                      <td className="mono">{formatVND(alert.amount)}</td>
                      <td>
                        <span className={`status-pill ${alert.riskLevel === 'HIGH' ? 'status-danger' : alert.riskLevel === 'MEDIUM' ? 'status-warning' : 'status-success'}`}>
                          {alert.riskLevel} · {Math.round(alert.fraudProbability * 100)}%
                        </span>
                      </td>
                      <td><span className={`status-pill ${alert.status === 'PENDING' ? 'status-warning' : alert.status === 'APPROVED' ? 'status-success' : 'status-danger'}`}>{alertStatus(alert.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state"><strong>Không có cảnh báo trong mục này</strong>Chọn bộ lọc khác để xem lịch sử.</div>
          )}
        </section>

        <aside className="panel panel-pad alert-detail">
          {selectedAlert ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
                <div>
                  <h2 className="section-title">Chi tiết điều tra</h2>
                  <p className="section-note mono">{selectedAlert.transactionRef}</p>
                </div>
                <span className={`status-pill ${selectedAlert.riskLevel === 'HIGH' ? 'status-danger' : 'status-warning'}`}>{selectedAlert.riskLevel}</span>
              </div>

              <div className="alert-amount">
                <span>Giá trị giao dịch</span>
                <strong className="mono">{formatVND(selectedAlert.amount)}</strong>
              </div>

              <div className="risk-score">
                <span className="section-note">Điểm rủi ro</span>
                <div className="risk-meter"><span style={{ width: `${Math.round(selectedAlert.fraudProbability * 100)}%` }} /></div>
                <strong className="mono risk-percent">{Math.round(selectedAlert.fraudProbability * 100)}%</strong>
              </div>

              <div className="alert-parties">
                <div><span>Người gửi</span><strong>{selectedAlert.senderName}</strong><small className="mono">{selectedAlert.senderWalletNumber}</small></div>
                <ArrowRight size={14} />
                <div><span>Người nhận</span><strong>{selectedAlert.receiverName}</strong><small className="mono">{selectedAlert.receiverWalletNumber}</small></div>
              </div>

              <div style={{ marginTop: 18 }}>
                <h3 className="section-title" style={{ fontSize: 11 }}>Tín hiệu của mô hình</h3>
                <ul className="alert-signals">
                  {selectedAlert.reasonSignals.map((signal) => (
                    <li key={signal}><AlertTriangle size={13} /><span>{signal}</span></li>
                  ))}
                </ul>
              </div>

              <p className="section-note">Model {selectedAlert.modelVersion} · {formatDate(selectedAlert.createdAt)}</p>
              {selectedAlert.notes && <div className="review-note"><strong>Ghi chú trước đó</strong><span>{selectedAlert.notes}</span></div>}

              {selectedAlert.status === 'PENDING' ? (
                <div className="form-grid" style={{ marginTop: 16 }}>
                  <label className="field">
                    <span className="field-label">Ghi chú điều tra (tùy chọn)</span>
                    <textarea
                      className="field-control review-textarea"
                      placeholder="Ghi lại căn cứ cho quyết định..."
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={3}
                    />
                  </label>
                  <div className="form-actions">
                    <Button type="button" variant="danger" className="flex-1" onClick={() => handleReview('REJECT')}>
                      <CircleAlert size={14} /> Từ chối
                    </Button>
                    <Button type="button" className="flex-1" onClick={() => handleReview('APPROVE')}>
                      <ShieldCheck size={14} /> Phê duyệt
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="review-note" style={{ marginTop: 16 }}>
                  <strong>Đã {selectedAlert.status === 'APPROVED' ? 'phê duyệt' : 'từ chối'}</strong>
                  <span>{selectedAlert.reviewedBy ?? 'Admin User'} · {selectedAlert.reviewedAt ? formatDate(selectedAlert.reviewedAt) : 'Đã lưu trong mock data'}</span>
                </div>
              )}
            </>
          ) : (
            <div className="empty-state"><span className="transaction-icon" style={{ margin: '0 auto 12px' }}><ArrowDownLeft size={16} /></span><strong>Chọn cảnh báo để điều tra</strong>Thông tin mô hình và quyết định sẽ xuất hiện tại đây.</div>
          )}
        </aside>
      </div>
    </div>
  );
}

function alertStatus(status: string) {
  return ({ PENDING: 'Chờ xử lý', APPROVED: 'Đã phê duyệt', REJECTED: 'Đã từ chối' } as Record<string, string>)[status] ?? status;
}
