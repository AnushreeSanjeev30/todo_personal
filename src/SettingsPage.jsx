import React, { useState, useEffect } from 'react'
import { X, Check, Save } from 'lucide-react'
import { getOnboardingData, saveOnboarding, logout } from './api'

const FOCUS_PEAK_OPTIONS = [
  'Early morning (6–9 AM)',
  'Morning (8–11 AM)',
  'Late morning (9–12 PM)',
  'Afternoon (12–4 PM)',
  'Evening (5–10 PM)',
]

const DURATION_OPTIONS = [
  { value: 30, label: '30 mins' },
  { value: 45, label: '45 mins' },
  { value: 60, label: '1 hour' },
  { value: 90, label: '1.5 hours' },
]

const ESTIMATION_OPTIONS = [
  { value: 'I always underestimate', desc: 'Add 50% buffer' },
  { value: 'Fairly accurate',        desc: 'Add 20% buffer' },
  { value: 'I overestimate',         desc: 'Use as-is' },
]

const WORK_STYLE_OPTIONS = [
  { value: 'Quiet environment', icon: '🤫' },
  { value: 'Group study',       icon: '👥' },
  { value: 'Music on',          icon: '🎵' },
  { value: 'Flexible',          icon: '🌊' },
]

const CATEGORY_OPTIONS = [
  { value: 'study',    label: 'Study',           icon: '📚' },
  { value: 'health',   label: 'Health & fitness', icon: '🏋️' },
  { value: 'work',     label: 'Work',             icon: '💼' },
  { value: 'personal', label: 'Personal',         icon: '🏠' },
  { value: 'projects', label: 'Projects',         icon: '🛠️' },
]

const WORK_HOURS = Array.from({ length: 19 }, (_, i) => i + 4)

function fmtHour(h) {
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:00 ${period}`
}

export default function SettingsPage({ onClose, onSaved, onLogout }) {
  const [answers, setAnswers] = useState({
    focus_peak_label: 'Morning (8–11 AM)',
    focus_duration_mins: 60,
    work_start_hour: 7,
    work_end_hour: 22,
    estimation_label: 'Fairly accurate',
    work_style: 'Flexible',
    priority_categories: ['study', 'health', 'work', 'personal'],
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getOnboardingData()
      .then(data => {
        if (data && Object.keys(data).length > 0) setAnswers(data)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  function set(field, value) {
    setAnswers(a => ({ ...a, [field]: value }))
    setSaved(false)
  }

  function toggleCategory(cat) {
    setAnswers(a => {
      const cats = a.priority_categories
      return {
        ...a,
        priority_categories: cats.includes(cat)
          ? cats.filter(c => c !== cat)
          : [...cats, cat],
      }
    })
    setSaved(false)
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      await saveOnboarding(answers)
      setSaved(true)
      onSaved?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function handleLogout() {
    logout()
    onLogout()
  }

  if (loading) return null

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg-surface)', border: '1px solid var(--border-bright)',
          borderRadius: 'var(--radius-xl)', padding: 32,
          width: 500, maxWidth: '95vw', maxHeight: '90vh',
          display: 'flex', flexDirection: 'column', gap: 20,
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Preferences</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Changes apply to your next generated schedule
            </div>
          </div>
          <button onClick={onClose} style={{ color: 'var(--text-muted)', padding: 4, borderRadius: 6 }}>
            <X size={18} />
          </button>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />

        {/* Focus peak */}
        <Section title="Focus peak window" subtitle="When do you think best?">
          <DropdownSelect
            value={answers.focus_peak_label}
            options={FOCUS_PEAK_OPTIONS}
            onChange={v => set('focus_peak_label', v)}
          />
        </Section>

        {/* Focus duration */}
        <Section title="Focus duration" subtitle="How long before you need a break?">
          <div style={{ display: 'flex', gap: 8 }}>
            {DURATION_OPTIONS.map(opt => (
              <ChipButton
                key={opt.value}
                label={opt.label}
                selected={answers.focus_duration_mins === opt.value}
                onClick={() => set('focus_duration_mins', opt.value)}
              />
            ))}
          </div>
        </Section>

        {/* Work hours */}
        <Section title="Work hours" subtitle="Tasks only scheduled in this window">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <select
              value={answers.work_start_hour}
              onChange={e => set('work_start_hour', Number(e.target.value))}
              style={selectStyle}
            >
              {WORK_HOURS.slice(0, 14).map(h => (
                <option key={h} value={h}>{fmtHour(h)}</option>
              ))}
            </select>
            <span style={{ color: 'var(--text-muted)' }}>→</span>
            <select
              value={answers.work_end_hour}
              onChange={e => set('work_end_hour', Number(e.target.value))}
              style={selectStyle}
            >
              {WORK_HOURS.slice(4).map(h => (
                <option key={h} value={h}>{fmtHour(h)}</option>
              ))}
            </select>
          </div>
        </Section>

        {/* Task estimation */}
        <Section title="Task estimation accuracy" subtitle="How accurate are your time estimates?">
          <DropdownSelect
            value={answers.estimation_label}
            options={ESTIMATION_OPTIONS.map(o => o.value)}
            onChange={v => set('estimation_label', v)}
          />
        </Section>

        {/* Work style */}
        <Section title="Work style">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {WORK_STYLE_OPTIONS.map(opt => (
              <ChipButton
                key={opt.value}
                label={`${opt.icon} ${opt.value}`}
                selected={answers.work_style === opt.value}
                onClick={() => set('work_style', opt.value)}
              />
            ))}
          </div>
        </Section>

        {/* Priority categories */}
        <Section title="Task categories" subtitle="Select all that apply to your day">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {CATEGORY_OPTIONS.map(opt => (
              <ChipButton
                key={opt.value}
                label={`${opt.icon} ${opt.label}`}
                selected={answers.priority_categories.includes(opt.value)}
                onClick={() => toggleCategory(opt.value)}
              />
            ))}
          </div>
        </Section>

        {error && (
          <div style={{
            background: 'rgba(232,93,107,0.12)', border: '1px solid rgba(232,93,107,0.3)',
            borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#E85D6B',
          }}>
            {error}
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button
            onClick={handleLogout}
            style={{
              padding: '11px 16px', borderRadius: 'var(--radius-md)',
              background: 'var(--bg-raised)', border: '1px solid var(--border-bright)',
              color: '#E85D6B', fontSize: 13, cursor: 'pointer',
            }}
          >
            Log out
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              flex: 1, padding: '11px', borderRadius: 'var(--radius-md)',
              background: saved ? 'rgba(52,211,153,0.15)' : 'var(--purple)',
              color: saved ? 'var(--teal)' : '#fff',
              fontSize: 14, fontWeight: 500, cursor: saving ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              border: saved ? '1px solid var(--teal)' : 'none',
            }}
          >
            {saved ? <><Check size={15} /> Saved</> : saving ? 'Saving…' : <><Save size={15} /> Save preferences</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// --- Small reusable components -----------------------------------------------

function Section({ title, subtitle, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 500 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{subtitle}</div>}
      </div>
      {children}
    </div>
  )
}

function DropdownSelect({ value, options, onChange }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      style={{ ...selectStyle, width: '100%' }}
    >
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

function ChipButton({ label, selected, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '7px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
        background: selected ? 'rgba(124,107,239,0.12)' : 'var(--bg-raised)',
        border: `1px solid ${selected ? 'var(--purple)' : 'var(--border-bright)'}`,
        color: selected ? 'var(--purple)' : 'var(--text-secondary)',
        fontWeight: selected ? 500 : 400, transition: 'all 0.15s',
      }}
    >
      {label}
    </button>
  )
}

const selectStyle = {
  flex: 1, padding: '9px 12px',
  background: 'var(--bg-raised)', border: '1px solid var(--border-bright)',
  borderRadius: 8, color: 'var(--text-primary)', fontSize: 13, cursor: 'pointer',
}
