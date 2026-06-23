import React, { useState } from 'react'
import { CalendarDays, ChevronRight, ChevronLeft, Check } from 'lucide-react'
import { saveOnboarding } from './api'

const STEPS = [
  {
    key: 'focus_peak_label',
    question: 'When does your brain work best?',
    subtitle: "We'll schedule your hardest tasks here",
    options: [
      'Early morning (6–9 AM)',
      'Morning (8–11 AM)',
      'Late morning (9–12 PM)',
      'Afternoon (12–4 PM)',
      'Evening (5–10 PM)',
    ],
    type: 'single',
  },
  {
    key: 'focus_duration_mins',
    question: 'How long can you focus before needing a break?',
    subtitle: "We'll auto-insert breaks after this long",
    options: [30, 45, 60, 90],
    labels: ['30 mins', '45 mins', '1 hour', '1.5 hours'],
    type: 'single',
  },
  {
    key: 'work_hours',
    question: 'When do you start and end your day?',
    subtitle: 'Tasks will only be scheduled in this window',
    type: 'time_range',
  },
  {
    key: 'estimation_label',
    question: 'How accurate are your task time estimates?',
    subtitle: 'Honest answer = better schedule',
    options: ['I always underestimate', 'Fairly accurate', 'I overestimate'],
    descriptions: [
      'Add 50% buffer to all estimates',
      'Add 20% buffer just in case',
      'Use your estimates as-is',
    ],
    type: 'single',
  },
  {
    key: 'work_style',
    question: 'How do you like to work?',
    subtitle: 'Helps us group and label tasks better',
    options: ['Quiet environment', 'Group study', 'Music on', 'Flexible'],
    icons: ['🤫', '👥', '🎵', '🌊'],
    type: 'single',
  },
  {
    key: 'priority_categories',
    question: 'What kinds of tasks fill your day?',
    subtitle: 'Select all that apply',
    options: ['study', 'health', 'work', 'personal', 'projects'],
    labels: ['Study', 'Health & fitness', 'Work', 'Personal', 'Projects'],
    icons: ['📚', '🏋️', '💼', '🏠', '🛠️'],
    type: 'multi',
  },
]

const WORK_HOURS = Array.from({ length: 19 }, (_, i) => i + 4) // 4 AM to 10 PM

function fmtHour(h) {
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:00 ${period}`
}

export default function OnboardingPage({ onComplete }) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState({
    focus_peak_label: '',
    focus_duration_mins: 60,
    work_start_hour: 7,
    work_end_hour: 22,
    estimation_label: '',
    work_style: '',
    priority_categories: [],
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  function canProceed() {
    if (current.type === 'multi') return answers.priority_categories.length > 0
    if (current.type === 'time_range') return answers.work_start_hour < answers.work_end_hour
    return !!answers[current.key]
  }

  function setAnswer(key, value) {
    setAnswers(a => ({ ...a, [key]: value }))
    setError('')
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
  }

  async function handleNext() {
    if (!canProceed()) {
      setError('Please make a selection to continue.')
      return
    }
    if (!isLast) {
      setStep(s => s + 1)
      return
    }
    // Last step — save
    setSaving(true)
    try {
      await saveOnboarding({
        focus_peak_label: answers.focus_peak_label,
        focus_duration_mins: answers.focus_duration_mins,
        work_start_hour: answers.work_start_hour,
        work_end_hour: answers.work_end_hour,
        estimation_label: answers.estimation_label,
        work_style: answers.work_style,
        priority_categories: answers.priority_categories,
      })
      onComplete()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
    }}>
      <div style={{
        width: 480, background: 'var(--bg-surface)',
        border: '1px solid var(--border-bright)',
        borderRadius: 'var(--radius-xl)', padding: 36,
        display: 'flex', flexDirection: 'column', gap: 24,
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'linear-gradient(135deg, var(--purple), var(--teal))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CalendarDays size={15} color="#fff" />
          </div>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Set up your schedule</span>
        </div>

        {/* Progress bar */}
        <div style={{ display: 'flex', gap: 4 }}>
          {STEPS.map((_, i) => (
            <div key={i} style={{
              flex: 1, height: 3, borderRadius: 2,
              background: i <= step ? 'var(--purple)' : 'var(--border)',
              transition: 'background 0.3s',
            }} />
          ))}
        </div>

        {/* Question */}
        <div>
          <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>
            {current.question}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {current.subtitle}
          </div>
        </div>

        {/* Answer area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {current.type === 'single' && current.options.map((opt, i) => {
            const label = current.labels ? current.labels[i] : opt
            const icon = current.icons ? current.icons[i] : null
            const desc = current.descriptions ? current.descriptions[i] : null
            const selected = answers[current.key] === opt
            return (
              <button
                key={opt}
                onClick={() => setAnswer(current.key, opt)}
                style={{
                  padding: '12px 14px', borderRadius: 10, textAlign: 'left',
                  background: selected ? 'rgba(124,107,239,0.12)' : 'var(--bg-raised)',
                  border: `1px solid ${selected ? 'var(--purple)' : 'var(--border-bright)'}`,
                  color: 'var(--text-primary)',
                  display: 'flex', alignItems: 'center', gap: 10,
                  transition: 'all 0.15s', cursor: 'pointer',
                }}
              >
                {icon && <span style={{ fontSize: 18 }}>{icon}</span>}
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: selected ? 500 : 400 }}>{label}</div>
                  {desc && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>}
                </div>
                {selected && <Check size={14} color="var(--purple)" />}
              </button>
            )
          })}

          {current.type === 'multi' && current.options.map((opt, i) => {
            const label = current.labels[i]
            const icon = current.icons[i]
            const selected = answers.priority_categories.includes(opt)
            return (
              <button
                key={opt}
                onClick={() => toggleCategory(opt)}
                style={{
                  padding: '12px 14px', borderRadius: 10, textAlign: 'left',
                  background: selected ? 'rgba(124,107,239,0.12)' : 'var(--bg-raised)',
                  border: `1px solid ${selected ? 'var(--purple)' : 'var(--border-bright)'}`,
                  color: 'var(--text-primary)',
                  display: 'flex', alignItems: 'center', gap: 10,
                  transition: 'all 0.15s', cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 18 }}>{icon}</span>
                <span style={{ fontSize: 14, fontWeight: selected ? 500 : 400 }}>{label}</span>
                {selected && <Check size={14} color="var(--purple)" style={{ marginLeft: 'auto' }} />}
              </button>
            )
          })}

          {current.type === 'time_range' && (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, display: 'block' }}>
                  Start time
                </label>
                <select
                  value={answers.work_start_hour}
                  onChange={e => setAnswer('work_start_hour', Number(e.target.value))}
                  style={{
                    width: '100%', padding: '10px 12px',
                    background: 'var(--bg-raised)', border: '1px solid var(--border-bright)',
                    borderRadius: 8, color: 'var(--text-primary)', fontSize: 14,
                  }}
                >
                  {WORK_HOURS.slice(0, 14).map(h => (
                    <option key={h} value={h}>{fmtHour(h)}</option>
                  ))}
                </select>
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: 18, marginTop: 20 }}>→</div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, display: 'block' }}>
                  End time
                </label>
                <select
                  value={answers.work_end_hour}
                  onChange={e => setAnswer('work_end_hour', Number(e.target.value))}
                  style={{
                    width: '100%', padding: '10px 12px',
                    background: 'var(--bg-raised)', border: '1px solid var(--border-bright)',
                    borderRadius: 8, color: 'var(--text-primary)', fontSize: 14,
                  }}
                >
                  {WORK_HOURS.slice(4).map(h => (
                    <option key={h} value={h}>{fmtHour(h)}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div style={{
            background: 'rgba(232,93,107,0.12)', border: '1px solid rgba(232,93,107,0.3)',
            borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#E85D6B',
          }}>
            {error}
          </div>
        )}

        {/* Navigation */}
        <div style={{ display: 'flex', gap: 10 }}>
          {step > 0 && (
            <button
              onClick={() => setStep(s => s - 1)}
              style={{
                padding: '11px 16px', borderRadius: 'var(--radius-md)',
                background: 'var(--bg-raised)', border: '1px solid var(--border-bright)',
                color: 'var(--text-secondary)', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 6, fontSize: 14,
              }}
            >
              <ChevronLeft size={15} /> Back
            </button>
          )}
          <button
            onClick={handleNext}
            disabled={saving}
            style={{
              flex: 1, padding: '11px', borderRadius: 'var(--radius-md)',
              background: 'var(--purple)', color: '#fff',
              fontSize: 14, fontWeight: 500, cursor: saving ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? 'Saving…' : isLast ? 'Build my scheduler →' : <>Next <ChevronRight size={15} /></>}
          </button>
        </div>

        {/* Step counter */}
        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)' }}>
          {step + 1} of {STEPS.length}
        </div>
      </div>
    </div>
  )
}
