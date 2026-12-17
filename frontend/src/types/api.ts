// ===== Auth =====
export interface RegisterRequest {
  fullName: string
  email: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  tokenType: string
}

export interface UserResponse {
  userId: string
  email: string
  fullName: string
  status: string
  createdAt: string
}

// ===== Wallet =====
export type WalletStatus = 'ACTIVE' | 'SUSPENDED' | 'CLOSED'

export interface WalletResponse {
  walletId: string
  userId?: string
  ownerName?: string
  walletNumber: string
  currency: string
  balance: number
  status: WalletStatus
  createdAt: string
}

export interface Beneficiary {
  id: string
  walletNumber: string
  ownerName: string
  nickname: string
  bankHint?: string
  createdAt: string
}

// ===== Transaction =====
export type TransactionType = 'TRANSFER' | 'DEPOSIT' | 'WITHDRAWAL'
export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'FLAGGED' | 'CANCELLED'
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN'

export interface LedgerEntryItem {
  entryId: string
  accountName: string
  entryType: 'DEBIT' | 'CREDIT'
  amount: number
}

export interface TransactionResponse {
  transactionId: string
  reference: string
  type: TransactionType
  amount: number
  currency: string
  status: TransactionStatus
  fraudRiskLevel: RiskLevel
  fraudScore?: number
  modelVersion?: string
  description: string
  category?: string
  senderWalletNumber?: string
  senderName?: string
  receiverWalletNumber?: string
  receiverName?: string
  idempotencyKey?: string
  ledgerEntries?: LedgerEntryItem[]
  createdAt: string
}

export interface TransferRequest {
  receiverWalletNumber: string
  amount: number
  description: string
}

// ===== Payment =====
export interface DepositRequest {
  amount: number
  description?: string
}

export interface DepositResponse {
  orderId: string
  paymentUrl: string
  expiredAt: string
}

export interface WithdrawRequest {
  amount: number
  bankAccountNumber: string
  bankCode: string
  description?: string
}

// ===== Analytics =====
export interface SpendingBreakdownItem {
  label: string
  amount: number
  lastMonthAmount?: number
  percentage: number
  transactionCount: number
  vsLastPeriod: string
}

export interface SpendingResponse {
  period: { from: string; to: string }
  totalSpent: number
  currency: string
  breakdown: SpendingBreakdownItem[]
}

export interface ForecastResponse {
  currentMonthSpent: number
  forecastEndOfMonth: number
  remainingDays: number
  dailyAverage: number
  confidenceInterval: { lower: number; upper: number }
  lastUpdated: string
}

// ===== Notifications & Sessions =====
export interface NotificationItem {
  id: string
  title: string
  message: string
  type: 'SUCCESS' | 'WARNING' | 'ERROR' | 'INFO'
  read: boolean
  createdAt: string
}

export interface SessionItem {
  id: string
  device: string
  browser: string
  ipAddress: string
  location: string
  lastActiveAt: string
  current: boolean
}

// ===== Admin =====
export interface FraudAlertItem {
  alertId: string
  transactionId: string
  transactionRef: string
  amount: number
  senderWalletNumber: string
  senderName: string
  receiverWalletNumber: string
  receiverName: string
  fraudProbability: number
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW'
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  modelVersion: string
  reasonSignals: string[]
  notes?: string
  reviewedBy?: string
  reviewedAt?: string
  createdAt: string
}

export interface AdminUserItem {
  userId: string
  fullName: string
  email: string
  status: 'ACTIVE' | 'SUSPENDED'
  walletId: string
  walletNumber: string
  walletBalance: number
  walletStatus: WalletStatus
  createdAt: string
  role: 'CUSTOMER' | 'ADMIN'
}

export interface AuditLogItem {
  id: string
  actorName: string
  action: string
  resourceType: string
  resourceId: string
  details: string
  oldValue?: Record<string, unknown>
  newValue?: Record<string, unknown>
  createdAt: string
}

// ===== Common =====
export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  page: number
  size: number
}

export interface ErrorResponse {
  code: string
  message: string
  path: string
  timestamp: string
  fieldErrors?: Array<{ field: string; message: string }>
}
