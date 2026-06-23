import React from 'react'
import { Brain, TrendingUp, AlertTriangle, CheckCircle2, Mic } from 'lucide-react'
import FocusArc from './FocusArc'

export default function Sidebar({ profile, stats, onVoiceInput }) {
  return (
    <aside style={{
      width: 260, flexShrink: 0,
      display: 'flex', flexDirection: 'column', gap: 16,
    }}>
      {/* Profile card */}
      <div style={{
        background: 'var(--bg-surface)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-xl)', padding: '24px 20px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
      }}>
        <div style={{
          width: 48, height: 48, borderRadius: '50%',
          background: 'linear-gradient(135deg, var(--purple), var(--teal))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 20, color: '#fff', fontWeight: 600,
        }}>
          {profile.name[0]}
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 500 }}>{profile.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
            PES University · CS Engineering
          </div>
        </div>
        <FocusArc score={profile.focusScore} peakWindow={profile.focusPeak} />
      </div>

      {/* Voice input button */}
      <button
        onClick={onVoiceInput}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          padding: '14px 20px',
          background: 'var(--purple-glow)',
          border: '1px solid var(--purple-dim)',
          borderRadius: 'var(--radius-lg)',
          color: 'var(--text-primary)', fontSize: 14, fontWeight: 500,
          transition: 'background 0.2s, border-color 0.2s',
          width: '100%',
        }}
        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(124,107,239,0.25)'; e.currentTarget.style.borderColor = 'var(--purple)' }}
        onMouseLeave={e => { e.currentTarget.style.background = 'var(--purple-glow)'; e.currentTarget.style.borderColor = 'var(--purple-dim)' }}
      >
        <Mic size={16} color="var(--purple)" />
        Add tasks by voice
      </button>

      {/* Stats */}
      <div style={{
        background: 'var(--bg-surface)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-xl)', padding: '16px 20px',
        display: 'flex', flexDirection: 'column', gap: 14,
      }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          Today
        </span>
        {stats.map(s => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{s.label}</span>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 500 }}>{s.value}</div>
              {s.delta && (
                <div style={{ fontSize: 10, color: s.positive ? 'var(--teal)' : 'var(--coral)', marginTop: 1 }}>
                  {s.delta}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* AI profile insights */}
      <div style={{
        background: 'var(--bg-surface)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-xl)', padding: '16px 20px',
        display: 'flex', flexDirection: 'column', gap: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Brain size={13} color="var(--purple)" />
          <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            Your profile
          </span>
        </div>
        {[
          { icon: <TrendingUp size={12} />, label: 'Avg focus', value: `${profile.avgFocusMins} min` },
          { icon: <CheckCircle2 size={12} />, label: 'Duration factor', value: `${profile.durationMultiplier}×` },
          { icon: <AlertTriangle size={12} />, label: 'Burnout risk', value: profile.burnoutRisk },
        ].map(item => (
          <div key={item.label} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '8px 10px',
            background: 'var(--bg-raised)', borderRadius: 'var(--radius-sm)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
              {item.icon}
              <span style={{ fontSize: 12 }}>{item.label}</span>
            </div>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text-primary)' }}>{item.value}</span>
          </div>
        ))}
      </div>
    </aside>
  )
}
