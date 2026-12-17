/**
 * Format a number as Vietnamese Dong (VND)
 */
export const formatVND = (amount: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

/**
 * Format a number with thousand separators (no currency symbol)
 */
export const formatNumber = (amount: number): string => {
  return new Intl.NumberFormat('vi-VN').format(amount)
}

/**
 * Parse a VND formatted string back to number
 */
export const parseVND = (formatted: string): number => {
  return parseInt(formatted.replace(/[^\d]/g, ''), 10) || 0
}
