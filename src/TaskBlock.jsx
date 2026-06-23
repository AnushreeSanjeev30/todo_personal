import React, { useState } from 'react'
import { Clock, Tag, Zap, X, CheckCircle2 } from 'lucide-react'

const COLOR_MAP = {
  purple: { bg: 'rgba(124,107,239,0.15)', border: '#7C6BEF', accent: '#7C6BEF', text: '#C4BCFF' },
  teal:   { bg: 'rgba(29,184,138,0.12)',  border: '#1DB88A', accent: '#1DB88A', text: '#7DDDBE' },
  amber:  { bg: 'rgba(232,151,58,0.12)',  border: '#E8973A', accent: '#E8973A', text: '#F0C080' },
  muted:  { bg: 'rgba(255,255,255,0.04)', border: 'rgba(255,255,255,0.1)', accent: 'var(--text-muted)', text: 'var(--text-secondary)' },
}

const PRIORITY_DOT = {
  critical: '#E85D6B',
  high:     '#E8973A',
  medium:   '#7C6BEF',
  low:      'var(--text-muted)',
}

export default function TaskBlock({ task, pixelsPerHour, isNow, onComplete }) {
  const [expanded, setExpanded] = useState(false)
  const [done, setDone] = useState(false)

  const durationMins = (task.endHour - task.startHour) * 60 + (task.endMin - task.startMin)
  const height = Math.max((durationMins / 60) * pixelsPerHour - 8, 36)
  const colors = COLOR_MAP[task.color] || COLOR_MAP.purple
  const isBreak = task.category === 'break'

  function handleComplete(e) {
    e.stopPropagation()
    setDone(d => !d)
    onComplete && onComplete(task.id)
  }

  if (isBreak) {
    return (
      <div style={{
        height,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 12px',
        borderRadius: 'var(--radius-sm)',
        border: '1px dashed rgba(255,255,255,0.08)',
        color: 'var(--text-muted)',
        fontSize: 12,
      }}>
        <span>{task.icon}</span>
        <span>Break — {durationMins} min</span>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--purple)', opacity: 0.7 }}>{task.aiNote}</span>
      </div>
    )
  }

  return (
    <div
      onClick={() => setExpanded(e => !e)}
      style={{
        height: expanded ? 'auto' : height,
        minHeight: height,
        background: colors.bg,
        border: `1px solid ${isNow ? colors.border : 'rgba(255,255,255,0.06)'}`,
        borderLeft: `3px solid ${colors.border}`,
        borderRadius: 'var(--radius-md)',
        padding: '10px 12px',
        cursor: 'pointer',
        transition: 'border-color 0.2s, background 0.2s',
        position: 'relative',
        opacity: done ? 0.45 : 1,
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = colors.border}
      onMouseLeave={e => !isNow && (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)')}
    >
      {/* Top row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>{task.icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{
              width: 6, height: 6, borderRadius: '50%',
              background: PRIORITY_DOT[task.priority], flexShrink: 0,
            }} />
            <span style={{
              fontSize: 13, fontWeight: 500, color: done ? 'var(--text-muted)' : 'var(--text-primary)',
              textDecoration: done ? 'line-through' : 'none',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{task.title}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <Clock size={10} color="var(--text-muted)" />
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-muted)' }}>
              {task.startHour.toString().padStart(2,'0')}:{task.startMin.toString().padStart(2,'0')}
              {' – '}
              {task.endHour.toString().padStart(2,'0')}:{task.endMin.toString().padStart(2,'0')}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{durationMins}m</span>
          </div>
        </div>
        <button
          onClick={handleComplete}
          style={{
            flexShrink: 0, padding: 4, borderRadius: 6,
            color: done ? colors.accent : 'var(--text-muted)',
            transition: 'color 0.2s',
          }}
        >
          <CheckCircle2 size={16} />
        </button>
      </div>

      {/* AI note chip */}
      {height > 60 && !expanded && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 4,
          marginTop: 8, padding: '3px 8px',
          background: 'rgba(124,107,239,0.1)', borderRadius: 20,
          width: 'fit-content',
        }}>
          <Zap size={10} color="var(--purple)" />
          <span style={{ fontSize: 10, color: colors.text }}>{task.aiNote}</span>
        </div>
      )}

      {/* Expanded detail */}
      {expanded && (
        <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
            <Zap size={11} color="var(--purple)" />
            <span style={{ fontSize: 11, color: 'var(--purple)', fontWeight: 500 }}>AI reasoning</span>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 10 }}>
            {task.aiNote}. Duration estimated at {Math.round(task.estimatedMins * 1.4)} min (your 1.4× factor applied).
          </p>
          {task.tags.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {task.tags.map(tag => (
                <span key={tag} style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  fontSize: 11, color: colors.text,
                  background: colors.bg, border: `1px solid ${colors.border}30`,
                  borderRadius: 20, padding: '2px 8px',
                }}>
                  <Tag size={9} /> {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
