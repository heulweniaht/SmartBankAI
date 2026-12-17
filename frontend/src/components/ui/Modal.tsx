import { X } from 'lucide-react'
import { useEffect } from 'react'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
}

const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' }

export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  useEffect(() => {
    if (!open) {
      document.body.style.overflow = ''
      return
    }
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div
        className="animate-backdrop-enter absolute inset-0 bg-[#091a32]/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className={`animate-modal-enter relative w-full ${sizes[size]} bg-white rounded-2xl border border-[#dbe3ee] shadow-[0_24px_48px_rgba(9,26,50,0.22)] overflow-hidden`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#edf1f7] bg-[#f8fafc]">
          <h2 className="text-base font-bold text-[#0f294a]">{title}</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            aria-label="Đóng hộp thoại"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}
