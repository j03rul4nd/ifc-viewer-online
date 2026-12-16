// ─── Pointer dot and black screen ────────────────────────────────────────────
// The pointer never takes the mouse: the presenter orbits and points at once.
// It writes the position straight to the element, so moving it renders nothing.

import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

export function PointerDot() {
  const dot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const move = (e: PointerEvent): void => {
      if (!dot.current) return
      dot.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`
      dot.current.style.opacity = '1'
    }
    const leave = (): void => { if (dot.current) dot.current.style.opacity = '0' }
    // Capture: the 3D canvas stops some pointer events while it orbits.
    window.addEventListener('pointermove', move, true)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move, true)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])
  return createPortal(
    <div
      ref={dot} aria-hidden data-testid="meeting-pointer"
      className="fixed left-0 top-0 z-[190] w-5 h-5 rounded-full pointer-events-none opacity-0"
      style={{
        background: 'color-mix(in srgb, var(--danger) 85%, transparent)',
        boxShadow: '0 0 0 5px color-mix(in srgb, var(--danger) 28%, transparent), 0 0 18px 6px color-mix(in srgb, var(--danger) 45%, transparent)',
      }}
    />,
    document.body,
  )
}

export function BlankScreen({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('meeting')
  return createPortal(
    <button
      onClick={onClose} aria-label={t('tools.unblank')} data-testid="meeting-blank"
      className="fixed inset-0 z-[195] cursor-none"
      style={{ background: 'black' /* theme-allow-color: a black screen is the point */ }}
    />,
    document.body,
  )
}
