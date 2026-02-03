'use client'

import type { CSSProperties } from 'react'
import type { ModeType } from '@/lib/socket/types'
import { colors, shadows } from '@/lib/theme'

interface ModeToggleProps {
  mode: ModeType
  pendingMode: ModeType | null
  onChange: (mode: ModeType) => void
}

export function ModeToggle({ mode, pendingMode, onChange }: ModeToggleProps) {
  const isPending = !!pendingMode
  const activeMode = mode

  const baseButtonStyle: CSSProperties = {
    border: '1px solid rgba(255, 255, 255, 0.7)',
  }

  const activeStyle: CSSProperties = {
    background: `linear-gradient(135deg, ${colors.sage} 0%, ${colors.sageDark} 100%)`,
    color: colors.cream,
    boxShadow: shadows.soft,
  }

  const inactiveStyle: CSSProperties = {
    background: 'transparent',
    color: `${colors.charcoalLight}`,
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="glass rounded-full px-2 py-1 flex items-center gap-1 shadow-sm"
        style={{ boxShadow: shadows.soft }}
      >
        <button
          type="button"
          className="relative px-4 py-2 rounded-full text-[0.85rem] font-medium transition-all duration-200"
          style={{
            ...baseButtonStyle,
            ...(activeMode === 'demo' ? activeStyle : inactiveStyle),
            opacity: isPending && pendingMode !== 'demo' ? 0.6 : 1,
          }}
          onClick={() => onChange('demo')}
          disabled={isPending}
          title="More sensitive (presentation mode)"
        >
          <span className="relative z-10">Demo</span>
          {pendingMode === 'demo' && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.7rem] opacity-80">
              •••
            </span>
          )}
        </button>

        <button
          type="button"
          className="relative px-4 py-2 rounded-full text-[0.85rem] font-medium transition-all duration-200"
          style={{
            ...baseButtonStyle,
            ...(activeMode === 'normal' ? activeStyle : inactiveStyle),
            opacity: isPending && pendingMode !== 'normal' ? 0.6 : 1,
          }}
          onClick={() => onChange('normal')}
          disabled={isPending}
          title="Conservative (real-world behavior)"
        >
          <span className="relative z-10">Normal</span>
          {pendingMode === 'normal' && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.7rem] opacity-80">
              •••
            </span>
          )}
        </button>
      </div>

      <div className="text-[0.75rem] font-light tracking-wide" style={{ color: colors.charcoalLight }}>
        {activeMode === 'demo' ? 'Mode: Demo' : 'Mode: Normal'}
      </div>
    </div>
  )
}
