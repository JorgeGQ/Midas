'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import {
  ShieldCheck,
  LayoutGrid,
  ClipboardList,
  TriangleAlert,
  ArrowRight,
  Download,
  Clock3,
  Activity,
  Search,
  Check,
  Zap,
  Globe,
  Moon,
  Sun,
  Bell,
  ExternalLink,
  BrainCircuit,
  Mail,
  Hash,
  Send,
  ShieldBan,
  X,
  Server,
  UsersRound,
  LogOut,
  ChevronDown,
} from 'lucide-react'

interface IconProps {
  name?: string
  size?: number
}

export function Icon({ name = 'shield', size = 20 }: IconProps) {
  const icons = {
    shield: ShieldCheck,
    grid: LayoutGrid,
    list: ClipboardList,
    alert: TriangleAlert,
    arrow: ArrowRight,
    down: Download,
    clock: Clock3,
    pulse: Activity,
    search: Search,
    check: Check,
    bolt: Zap,
    globe: Globe,
    bell: Bell,
    external: ExternalLink,
    brain: BrainCircuit,
    mail: Mail,
    slack: Hash,
    send: Send,
    block: ShieldBan,
    moon: Moon,
    sun: Sun,
    close: X,
    server: Server,
    users: UsersRound,
    logout: LogOut,
    chevron: ChevronDown,
  }
  const Symbol = icons[name as keyof typeof icons] || ShieldCheck
  return <Symbol size={size} strokeWidth={2.5} aria-hidden="true" />
}

export function Modal({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="modal card dialog-modal"
      aria-label={label}
      onCancel={onClose}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return
        const controls = e.currentTarget.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]',
        )
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            onClose()
        }
      }}
    >
      <div className="modal-header">
        <span className="eyebrow">{label}</span>
        <button className="close" aria-label="Cerrar panel" autoFocus onClick={onClose}>
          <Icon name="close" size={17} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
