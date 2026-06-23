import React, { useRef, useEffect } from 'react'
import TaskBlock from './TaskBlock'

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7) // 7 AM to 10 PM
const PX_PER_HOUR = 90

function formatHour(h) {
  if (h === 12) return '12 PM'
  if (h === 0 || h === 24) return '12 AM'
  return h < 12 ? `${h} AM` : `${h - 12} PM`
}

export default function Timeline({ tasks }) {
  const nowRef = useRef(null)
  const now = new Date()
  const nowHour = now.getHours() + now.getMinutes() / 60
  const nowOffset = (nowHour - 7) * PX_PER_HOUR

  useEffect(() => {
    nowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  return (
    <div style={{ position: 'relative', paddingBottom: 40 }}>
      {/* Hour grid */}
      {HOURS.map(h => {
        const y = (h - 7) * PX_PER_HOUR
        return (
          <div key={h} style={{
            position: 'absolute', top: y, left: 0, right: 0,
            display: 'flex', alignItems: 'center', pointerEvents: 'none',
          }}>
            <span style={{
              fontFamily: 'var(--mono)', fontSize: 11,
              color: 'var(--text-muted)', width: 48, flexShrink: 0, userSelect: 'none',
            }}>{formatHour(h)}</span>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>
        )
      })}

      {/* Spacer for grid height */}
      <div style={{ height: HOURS.length * PX_PER_HOUR }} />

      {/* Task blocks layer */}
      <div style={{ position: 'absolute', top: 0, left: 56, right: 0 }}>
        {tasks.map(task => {
          const top = (task.startHour + task.startMin / 60 - 7) * PX_PER_HOUR + 4
          const isNow = nowHour >= task.startHour + task.startMin / 60
            && nowHour < task.endHour + task.endMin / 60
          return (
            <div key={task.id} style={{ position: 'absolute', top, left: 0, right: 0 }}>
              <TaskBlock
                task={task}
                pixelsPerHour={PX_PER_HOUR}
                isNow={isNow}
              />
            </div>
          )
        })}
      </div>

      {/* Now indicator */}
      {nowHour >= 7 && nowHour <= 23 && (
        <div
          ref={nowRef}
          style={{
            position: 'absolute', top: nowOffset, left: 48, right: 0,
            display: 'flex', alignItems: 'center', gap: 4, pointerEvents: 'none', zIndex: 10,
          }}
        >
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#E85D6B', flexShrink: 0 }} />
          <div style={{ flex: 1, height: 1, background: '#E85D6B', opacity: 0.6 }} />
          <span style={{
            fontFamily: 'var(--mono)', fontSize: 10, color: '#E85D6B',
            background: 'var(--bg-base)', padding: '1px 4px', borderRadius: 3,
          }}>
            {now.getHours().toString().padStart(2,'0')}:{now.getMinutes().toString().padStart(2,'0')}
          </span>
        </div>
      )}
    </div>
  )
}
