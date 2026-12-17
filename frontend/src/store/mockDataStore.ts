import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  WalletResponse,
  TransactionResponse,
  Beneficiary,
  NotificationItem,
  SessionItem,
  FraudAlertItem,
  AdminUserItem,
  AuditLogItem,
} from '../types/api'
import {
  mockAllWallets,
  mockTransactions,
  mockBeneficiaries,
  mockNotifications,
  mockSessions,
  mockFraudAlerts,
  mockUsers,
  mockAuditLogs,
} from '../mock/data'

interface RegisteredAccount {
  userId: string
  fullName: string
  email: string
  password: string
  walletId: string
  walletNumber: string
}

export interface TransferParams {
  senderWalletId: string
  receiverWalletNumber: string
  amount: number
  description: string
  category?: string
  idempotencyKey: string
}

export interface TransferResult {
  ok: boolean
  error?: string
  transaction?: TransactionResponse
  newBalance?: number
  duplicate?: boolean
}

interface MockDataState {
  wallets: WalletResponse[]
  transactions: TransactionResponse[]
  beneficiaries: Beneficiary[]
  notifications: NotificationItem[]
  sessions: SessionItem[]
  fraudAlerts: FraudAlertItem[]
  users: AdminUserItem[]
  auditLogs: AuditLogItem[]
  registeredAccounts: RegisteredAccount[]
  processedIdempotencyKeys: Record<string, TransactionResponse>

  // Auth / Account helpers
  registerAccount: (fullName: string, email: string, password: string) => { ok: boolean; error?: string }
  authenticate: (email: string, password: string) => {
    ok: boolean
    error?: string
    user?: { userId: string; email: string; fullName: string; role: 'CUSTOMER' | 'ADMIN' }
  }

  // Customer actions
  lookupWallet: (walletNumber: string) => WalletResponse | undefined
  executeTransfer: (params: TransferParams) => TransferResult
  executeDeposit: (walletId: string, amount: number, description?: string) => { ok: boolean; error?: string; transaction?: TransactionResponse }
  executeWithdraw: (walletId: string, amount: number, bankAccount: string, bankCode: string) => { ok: boolean; error?: string; transaction?: TransactionResponse }
  addBeneficiary: (walletNumber: string, nickname: string) => { ok: boolean; error?: string }
  removeBeneficiary: (id: string) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  revokeSession: (id: string) => void

  // Admin actions
  reviewFraudAlert: (alertId: string, decision: 'APPROVE' | 'REJECT', notes: string, actorName: string) => void
  toggleUserStatus: (userId: string, action: 'suspend' | 'activate', actorName: string) => void
  toggleWalletStatus: (walletId: string, action: 'lock' | 'unlock', reason: string, actorName: string) => void

  // Reset
  resetDemoData: () => void
}

const cloneInitialState = () => ({
  wallets: structuredClone(mockAllWallets),
  transactions: structuredClone(mockTransactions),
  beneficiaries: structuredClone(mockBeneficiaries),
  notifications: structuredClone(mockNotifications),
  sessions: structuredClone(mockSessions),
  fraudAlerts: structuredClone(mockFraudAlerts),
  users: structuredClone(mockUsers),
  auditLogs: structuredClone(mockAuditLogs),
  registeredAccounts: [] as RegisteredAccount[],
  processedIdempotencyKeys: {} as Record<string, TransactionResponse>,
})

export const useMockDataStore = create<MockDataState>()(
  persist(
    (set, get) => ({
      ...cloneInitialState(),

      registerAccount: (fullName, email, password) => {
        const normalizedEmail = email.trim().toLowerCase()
        const state = get()
        const exists =
          state.users.some((u) => u.email.toLowerCase() === normalizedEmail) ||
          state.registeredAccounts.some((a) => a.email.toLowerCase() === normalizedEmail)

        if (exists) {
          return { ok: false, error: 'Email này đã được đăng ký trong hệ thống.' }
        }

        const idx = state.wallets.length + 1
        const userId = `u-${String(idx + 10).padStart(3, '0')}`
        const walletId = `w-${String(idx + 10).padStart(3, '0')}`
        const walletNumber = `WALLET${String(idx).padStart(8, '0')}`
        const now = new Date().toISOString()

        const newWallet: WalletResponse = {
          walletId,
          userId,
          ownerName: fullName.trim(),
          walletNumber,
          currency: 'VND',
          balance: 5000000, // Starter demo balance
          status: 'ACTIVE',
          createdAt: now,
        }

        const newUser: AdminUserItem = {
          userId,
          fullName: fullName.trim(),
          email: normalizedEmail,
          status: 'ACTIVE',
          walletId,
          walletNumber,
          walletBalance: 5000000,
          walletStatus: 'ACTIVE',
          createdAt: now,
          role: 'CUSTOMER',
        }

        set({
          wallets: [...state.wallets, newWallet],
          users: [...state.users, newUser],
          registeredAccounts: [
            ...state.registeredAccounts,
            { userId, fullName: fullName.trim(), email: normalizedEmail, password, walletId, walletNumber },
          ],
        })

        return { ok: true }
      },

      authenticate: (email, password) => {
        const normalizedEmail = email.trim().toLowerCase()
        const state = get()

        if (normalizedEmail === 'admin@smartbank.com' && password === 'admin123') {
          return {
            ok: true,
            user: { userId: 'u-005', email: 'admin@smartbank.com', fullName: 'Admin User', role: 'ADMIN' },
          }
        }

        const reg = state.registeredAccounts.find((a) => a.email === normalizedEmail)
        if (reg) {
          if (reg.password !== password) {
            return { ok: false, error: 'Mật khẩu không đúng.' }
          }
          const userRecord = state.users.find((u) => u.userId === reg.userId)
          if (userRecord?.status === 'SUSPENDED') {
            return { ok: false, error: 'Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ quản trị viên.' }
          }
          return {
            ok: true,
            user: { userId: reg.userId, email: reg.email, fullName: reg.fullName, role: 'CUSTOMER' },
          }
        }

        const existingUser = state.users.find((u) => u.email.toLowerCase() === normalizedEmail)
        if (existingUser) {
          if (existingUser.status === 'SUSPENDED') {
            return { ok: false, error: 'Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ quản trị viên.' }
          }
          if (password.length >= 6) {
            return {
              ok: true,
              user: {
                userId: existingUser.userId,
                email: existingUser.email,
                fullName: existingUser.fullName,
                role: existingUser.role,
              },
            }
          }
          return { ok: false, error: 'Email hoặc mật khẩu không đúng (tối thiểu 6 ký tự).' }
        }

        // Demo fallback: any email + password >= 6 chars logs in as default demo customer
        if (normalizedEmail && password.length >= 6) {
          const defaultCustomer = state.users.find((u) => u.userId === 'u-001')
          if (defaultCustomer?.status === 'SUSPENDED') {
            return { ok: false, error: 'Tài khoản demo đang bị tạm khóa.' }
          }
          return {
            ok: true,
            user: {
              userId: 'u-001',
              email: normalizedEmail,
              fullName: 'Nguyen Van A',
              role: 'CUSTOMER',
            },
          }
        }

        return { ok: false, error: 'Email hoặc mật khẩu không đúng (tối thiểu 6 ký tự).' }
      },

      lookupWallet: (walletNumber) => {
        const normalized = walletNumber.trim().toUpperCase()
        return get().wallets.find((w) => w.walletNumber.toUpperCase() === normalized)
      },

      executeTransfer: ({ senderWalletId, receiverWalletNumber, amount, description, category = 'TRANSFER', idempotencyKey }) => {
        const state = get()

        // BR-08: Idempotency check
        if (state.processedIdempotencyKeys[idempotencyKey]) {
          const existingTxn = state.processedIdempotencyKeys[idempotencyKey]
          const senderWallet = state.wallets.find((w) => w.walletId === senderWalletId)
          return {
            ok: true,
            duplicate: true,
            transaction: existingTxn,
            newBalance: senderWallet?.balance ?? 0,
          }
        }

        const sender = state.wallets.find((w) => w.walletId === senderWalletId)
        if (!sender) return { ok: false, error: 'Không tìm thấy ví người gửi.' }
        if (sender.status !== 'ACTIVE') return { ok: false, error: 'Ví của bạn đang bị khóa, không thể chuyển tiền (BR-03).' }

        const normalizedTarget = receiverWalletNumber.trim().toUpperCase()
        const receiver = state.wallets.find((w) => w.walletNumber.toUpperCase() === normalizedTarget)
        if (!receiver) return { ok: false, error: 'Ví người nhận không tồn tại (BR-04).' }
        if (receiver.status !== 'ACTIVE') return { ok: false, error: 'Ví người nhận hiện không hoạt động hoặc đang bị khóa (BR-04).' }
        if (receiver.walletId === sender.walletId) return { ok: false, error: 'Không thể chuyển tiền đến chính ví của bạn (BR-05).' }
        if (isNaN(amount) || amount <= 0) return { ok: false, error: 'Số tiền giao dịch phải lớn hơn 0 (BR-06).' }
        if (amount > sender.balance) return { ok: false, error: 'Số dư khả dụng không đủ (BR-02).' }

        const now = new Date().toISOString()
        const txnId = `t-${Date.now()}`
        const ref = `TXN-${now.slice(0, 10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 900) + 100)}`

        const isHighRisk = amount >= 5000000
        const isMediumRisk = amount >= 2000000 && amount < 5000000
        const riskLevel = isHighRisk ? 'HIGH' : isMediumRisk ? 'MEDIUM' : 'LOW'
        const fraudScore = isHighRisk ? 0.84 : isMediumRisk ? 0.42 : 0.06
        const txnStatus = isHighRisk ? 'FLAGGED' : 'SUCCESS'

        const newTxn: TransactionResponse = {
          transactionId: txnId,
          reference: ref,
          type: 'TRANSFER',
          amount,
          currency: 'VND',
          status: txnStatus,
          fraudRiskLevel: riskLevel,
          fraudScore,
          modelVersion: 'xgb-fraud-v1.2',
          description: description.trim() || `Chuyển tiền đến ${receiver.ownerName ?? receiver.walletNumber}`,
          category,
          senderWalletNumber: sender.walletNumber,
          senderName: sender.ownerName,
          receiverWalletNumber: receiver.walletNumber,
          receiverName: receiver.ownerName,
          idempotencyKey,
          ledgerEntries: [
            { entryId: `le-${Date.now()}-1`, accountName: `${sender.walletNumber}_asset`, entryType: 'DEBIT', amount },
            {
              entryId: `le-${Date.now()}-2`,
              accountName: isHighRisk ? 'fraud_escrow_hold' : `${receiver.walletNumber}_asset`,
              entryType: 'CREDIT',
              amount,
            },
          ],
          createdAt: now,
        }

        const newSenderBalance = sender.balance - amount
        const updatedWallets = state.wallets.map((w) => {
          if (w.walletId === sender.walletId) return { ...w, balance: newSenderBalance }
          if (!isHighRisk && w.walletId === receiver.walletId) return { ...w, balance: w.balance + amount }
          return w
        })

        const updatedUsers = state.users.map((u) => {
          const matchingWallet = updatedWallets.find((w) => w.walletId === u.walletId)
          return matchingWallet ? { ...u, walletBalance: matchingWallet.balance } : u
        })

        const newNotifications = [...state.notifications]
        const updatedAlerts = [...state.fraudAlerts]

        if (isHighRisk) {
          updatedAlerts.unshift({
            alertId: `a-${Date.now()}`,
            transactionId: txnId,
            transactionRef: ref,
            amount,
            senderWalletNumber: sender.walletNumber,
            senderName: sender.ownerName ?? 'Customer',
            receiverWalletNumber: receiver.walletNumber,
            receiverName: receiver.ownerName ?? receiver.walletNumber,
            fraudProbability: fraudScore,
            riskLevel: 'HIGH',
            status: 'PENDING',
            modelVersion: 'xgb-fraud-v1.2',
            reasonSignals: ['Giá trị giao dịch lớn (>= 5.000.000 ₫)', 'Vượt ngưỡng giao dịch tức thời'],
            createdAt: now,
          })
          newNotifications.unshift({
            id: `n-${Date.now()}`,
            title: 'Giao dịch cần xác minh AI',
            message: `Giao dịch ${ref} (${amount.toLocaleString('vi-VN')} ₫) đã tạm giữ để Admin kiểm tra rủi ro.`,
            type: 'WARNING',
            read: false,
            createdAt: now,
          })
        } else {
          newNotifications.unshift({
            id: `n-${Date.now()}`,
            title: 'Chuyển tiền thành công',
            message: `Đã chuyển ${amount.toLocaleString('vi-VN')} ₫ đến ${receiver.ownerName ?? receiver.walletNumber}.`,
            type: 'SUCCESS',
            read: false,
            createdAt: now,
          })
        }

        set({
          wallets: updatedWallets,
          users: updatedUsers,
          transactions: [newTxn, ...state.transactions],
          fraudAlerts: updatedAlerts,
          notifications: newNotifications,
          processedIdempotencyKeys: { ...state.processedIdempotencyKeys, [idempotencyKey]: newTxn },
        })

        return { ok: true, transaction: newTxn, newBalance: newSenderBalance }
      },

      executeDeposit: (walletId, amount, description) => {
        const state = get()
        const wallet = state.wallets.find((w) => w.walletId === walletId)
        if (!wallet) return { ok: false, error: 'Không tìm thấy ví.' }
        if (wallet.status !== 'ACTIVE') return { ok: false, error: 'Ví đang bị khóa, không thể nạp tiền.' }
        if (isNaN(amount) || amount < 10000) return { ok: false, error: 'Số tiền nạp tối thiểu 10.000 ₫.' }

        const now = new Date().toISOString()
        const ref = `TXN-${now.slice(0, 10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 900) + 100)}`
        const newTxn: TransactionResponse = {
          transactionId: `t-${Date.now()}`,
          reference: ref,
          type: 'DEPOSIT',
          amount,
          currency: 'VND',
          status: 'SUCCESS',
          fraudRiskLevel: 'LOW',
          fraudScore: 0.02,
          modelVersion: 'xgb-fraud-v1.2',
          description: description?.trim() || 'Nạp tiền ví qua VNPay Sandbox',
          category: 'TRANSFER',
          receiverWalletNumber: wallet.walletNumber,
          receiverName: wallet.ownerName,
          ledgerEntries: [
            { entryId: `le-${Date.now()}-1`, accountName: 'vnpay_clearing_liability', entryType: 'DEBIT', amount },
            { entryId: `le-${Date.now()}-2`, accountName: `${wallet.walletNumber}_asset`, entryType: 'CREDIT', amount },
          ],
          createdAt: now,
        }

        const updatedWallets = state.wallets.map((w) =>
          w.walletId === walletId ? { ...w, balance: w.balance + amount } : w,
        )
        const updatedUsers = state.users.map((u) =>
          u.walletId === walletId ? { ...u, walletBalance: u.walletBalance + amount } : u,
        )

        set({
          wallets: updatedWallets,
          users: updatedUsers,
          transactions: [newTxn, ...state.transactions],
          notifications: [
            {
              id: `n-${Date.now()}`,
              title: 'Nạp tiền thành công',
              message: `Ví ${wallet.walletNumber} vừa nhận +${amount.toLocaleString('vi-VN')} ₫ từ VNPay Sandbox.`,
              type: 'SUCCESS',
              read: false,
              createdAt: now,
            },
            ...state.notifications,
          ],
        })

        return { ok: true, transaction: newTxn }
      },

      executeWithdraw: (walletId, amount, bankAccount, bankCode) => {
        const state = get()
        const wallet = state.wallets.find((w) => w.walletId === walletId)
        if (!wallet) return { ok: false, error: 'Không tìm thấy ví.' }
        if (wallet.status !== 'ACTIVE') return { ok: false, error: 'Ví đang bị khóa, không thể rút tiền.' }
        if (isNaN(amount) || amount < 50000) return { ok: false, error: 'Số tiền rút tối thiểu 50.000 ₫.' }
        if (amount > wallet.balance) return { ok: false, error: 'Số dư ví không đủ để rút.' }

        const now = new Date().toISOString()
        const ref = `TXN-${now.slice(0, 10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 900) + 100)}`
        const maskedAcc = bankAccount.slice(-4).padStart(bankAccount.length, '*')
        const newTxn: TransactionResponse = {
          transactionId: `t-${Date.now()}`,
          reference: ref,
          type: 'WITHDRAWAL',
          amount,
          currency: 'VND',
          status: 'SUCCESS',
          fraudRiskLevel: 'LOW',
          fraudScore: 0.04,
          modelVersion: 'xgb-fraud-v1.2',
          description: `Rút tiền về ${bankCode} (${maskedAcc})`,
          category: 'OTHER',
          senderWalletNumber: wallet.walletNumber,
          senderName: wallet.ownerName,
          ledgerEntries: [
            { entryId: `le-${Date.now()}-1`, accountName: `${wallet.walletNumber}_asset`, entryType: 'DEBIT', amount },
            { entryId: `le-${Date.now()}-2`, accountName: 'bank_settlement_payable', entryType: 'CREDIT', amount },
          ],
          createdAt: now,
        }

        const updatedWallets = state.wallets.map((w) =>
          w.walletId === walletId ? { ...w, balance: w.balance - amount } : w,
        )
        const updatedUsers = state.users.map((u) =>
          u.walletId === walletId ? { ...u, walletBalance: u.walletBalance - amount } : u,
        )

        set({
          wallets: updatedWallets,
          users: updatedUsers,
          transactions: [newTxn, ...state.transactions],
          notifications: [
            {
              id: `n-${Date.now()}`,
              title: 'Rút tiền thành công',
              message: `Đã chuyển ${amount.toLocaleString('vi-VN')} ₫ về tài khoản ${bankCode}.`,
              type: 'INFO',
              read: false,
              createdAt: now,
            },
            ...state.notifications,
          ],
        })

        return { ok: true, transaction: newTxn }
      },

      addBeneficiary: (walletNumber, nickname) => {
        const state = get()
        const normalized = walletNumber.trim().toUpperCase()
        const target = state.wallets.find((w) => w.walletNumber.toUpperCase() === normalized)
        if (!target) return { ok: false, error: 'Số ví không tồn tại trong hệ thống.' }
        if (state.beneficiaries.some((b) => b.walletNumber === target.walletNumber)) {
          return { ok: false, error: 'Số ví này đã có trong danh bạ thụ hưởng.' }
        }

        const newBeneficiary: Beneficiary = {
          id: `b-${Date.now()}`,
          walletNumber: target.walletNumber,
          ownerName: target.ownerName ?? target.walletNumber,
          nickname: nickname.trim() || (target.ownerName ?? target.walletNumber),
          createdAt: new Date().toISOString(),
        }

        set({ beneficiaries: [newBeneficiary, ...state.beneficiaries] })
        return { ok: true }
      },

      removeBeneficiary: (id) => {
        set((s) => ({ beneficiaries: s.beneficiaries.filter((b) => b.id !== id) }))
      },

      markNotificationRead: (id) => {
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        }))
      },

      markAllNotificationsRead: () => {
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        }))
      },

      revokeSession: (id) => {
        set((s) => ({ sessions: s.sessions.filter((sess) => sess.id !== id || sess.current) }))
      },

      reviewFraudAlert: (alertId, decision, notes, actorName) => {
        const state = get()
        const targetAlert = state.fraudAlerts.find((a) => a.alertId === alertId)
        if (!targetAlert) return

        const now = new Date().toISOString()
        const newAlertStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'
        const newTxnStatus = decision === 'APPROVE' ? 'SUCCESS' : 'FAILED'

        const updatedAlerts = state.fraudAlerts.map((a) =>
          a.alertId === alertId
            ? { ...a, status: newAlertStatus as 'APPROVED' | 'REJECTED', notes, reviewedBy: actorName, reviewedAt: now }
            : a,
        )

        const linkedTxn = state.transactions.find((t) => t.transactionId === targetAlert.transactionId)
        let updatedWallets = state.wallets
        let updatedUsers = state.users

        // Settle escrow if transaction was created during this demo session
        if (linkedTxn && linkedTxn.status === 'FLAGGED') {
          if (decision === 'APPROVE' && linkedTxn.receiverWalletNumber) {
            updatedWallets = state.wallets.map((w) =>
              w.walletNumber === linkedTxn.receiverWalletNumber ? { ...w, balance: w.balance + linkedTxn.amount } : w,
            )
          } else if (decision === 'REJECT' && linkedTxn.senderWalletNumber) {
            updatedWallets = state.wallets.map((w) =>
              w.walletNumber === linkedTxn.senderWalletNumber ? { ...w, balance: w.balance + linkedTxn.amount } : w,
            )
          }
          updatedUsers = state.users.map((u) => {
            const w = updatedWallets.find((wal) => wal.walletId === u.walletId)
            return w ? { ...u, walletBalance: w.balance } : u
          })
        }

        const updatedTransactions = state.transactions.map((t) =>
          t.transactionId === targetAlert.transactionId
            ? { ...t, status: newTxnStatus as 'SUCCESS' | 'FAILED' }
            : t,
        )

        const newAudit: AuditLogItem = {
          id: `al-${Date.now()}`,
          actorName,
          action: 'REVIEW_FRAUD_ALERT',
          resourceType: 'FraudAlert',
          resourceId: alertId,
          details: `Decision: ${newAlertStatus}. Notes: ${notes || 'Không có ghi chú.'}`,
          oldValue: { status: targetAlert.status, transactionStatus: linkedTxn?.status ?? 'FLAGGED' },
          newValue: { status: newAlertStatus, transactionStatus: newTxnStatus, notes },
          createdAt: now,
        }

        set({
          fraudAlerts: updatedAlerts,
          transactions: updatedTransactions,
          wallets: updatedWallets,
          users: updatedUsers,
          auditLogs: [newAudit, ...state.auditLogs],
        })
      },

      toggleUserStatus: (userId, action, actorName) => {
        const state = get()
        const target = state.users.find((u) => u.userId === userId)
        if (!target) return
        const now = new Date().toISOString()
        const nextStatus = action === 'suspend' ? 'SUSPENDED' : 'ACTIVE'

        const newAudit: AuditLogItem = {
          id: `al-${Date.now()}`,
          actorName,
          action: action === 'suspend' ? 'SUSPEND_USER' : 'ACTIVATE_USER',
          resourceType: 'User',
          resourceId: userId,
          details: `${action === 'suspend' ? 'Khóa' : 'Mở khóa'} tài khoản ${target.fullName} (${target.email}).`,
          oldValue: { status: target.status },
          newValue: { status: nextStatus, forcedLogout: action === 'suspend' },
          createdAt: now,
        }

        set({
          users: state.users.map((u) => (u.userId === userId ? { ...u, status: nextStatus } : u)),
          auditLogs: [newAudit, ...state.auditLogs],
        })
      },

      toggleWalletStatus: (walletId, action, reason, actorName) => {
        const state = get()
        const target = state.wallets.find((w) => w.walletId === walletId)
        if (!target) return
        const now = new Date().toISOString()
        const nextStatus = action === 'lock' ? 'SUSPENDED' : 'ACTIVE'

        const newAudit: AuditLogItem = {
          id: `al-${Date.now()}`,
          actorName,
          action: action === 'lock' ? 'LOCK_WALLET' : 'UNLOCK_WALLET',
          resourceType: 'Wallet',
          resourceId: walletId,
          details: `Reason: ${reason}`,
          oldValue: { status: target.status, walletNumber: target.walletNumber },
          newValue: { status: nextStatus, walletNumber: target.walletNumber, reason },
          createdAt: now,
        }

        set({
          wallets: state.wallets.map((w) => (w.walletId === walletId ? { ...w, status: nextStatus } : w)),
          users: state.users.map((u) => (u.walletId === walletId ? { ...u, walletStatus: nextStatus } : u)),
          auditLogs: [newAudit, ...state.auditLogs],
        })
      },

      resetDemoData: () => {
        set(cloneInitialState())
      },
    }),
    {
      name: 'smartbank-mock-v1',
    },
  ),
)
