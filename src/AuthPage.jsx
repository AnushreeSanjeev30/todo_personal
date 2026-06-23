import React, { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { login, register } from './api'

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }))
    setError('')
  }

  async function handleSubmit() {
    setError('')
    if (!form.username || !form.password) {
      setError('Username and password are required.')
      return
    }
    if (mode === 'register' && !form.email) {
      setError('Email is required.')
      return
    }
    setLoading(true)
    try {
      const result = mode === 'login'
        ? await login(form.username, form.password)
        : await register(form.username, form.email, form.password)
      onAuth(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)',
    }}>
      <div style={{
        width: 400, background: 'var(--bg-surface)',
        border: '1px solid var(--border-bright)',
        borderRadius: 'var(--radius-xl)', padding: 36,
        display: 'flex', flexDirection: 'column', gap: 20,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, var(--purple), var(--teal))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CalendarDays size={18} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 600 }}>ScheduleAI</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </div>
          </div>
        </div>

        {/* Fields */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input
            label="Username"
            value={form.username}
            onChange={v => set('username', v)}
            placeholder="anushree"
          />
          {mode === 'register' && (
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={v => set('email', v)}
              placeholder="you@email.com"
            />
          )}
          <Input
            label="Password"
            type="password"
            value={form.password}
            onChange={v => set('password', v)}
            placeholder="········"
            onEnter={handleSubmit}
          />
        </div>

        {/* Error */}
        {error && (
          <div style={{
            background: 'rgba(232,93,107,0.12)',
            border: '1px solid rgba(232,93,107,0.3)',
            borderRadius: 8, padding: '10px 14px',
            fontSize: 13, color: '#E85D6B',
          }}>
            {error}
          </div>
        )}

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={loading}
          style={{
            padding: '12px', borderRadius: 'var(--radius-md)',
            background: loading ? 'var(--bg-raised)' : 'var(--purple)',
            color: loading ? 'var(--text-muted)' : '#fff',
            fontSize: 14, fontWeight: 500,
            transition: 'opacity 0.2s', cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>

        {/* Toggle */}
        <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <span
            onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError('') }}
            style={{ color: 'var(--purple)', cursor: 'pointer', fontWeight: 500 }}
          >
            {mode === 'login' ? 'Sign up' : 'Log in'}
          </span>
        </div>
      </div>
    </div>
  )
}

function Input({ label, type = 'text', value, onChange, placeholder, onEnter }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        onKeyDown={e => e.key === 'Enter' && onEnter?.()}
        style={{
          padding: '10px 12px',
          background: 'var(--bg-raised)',
          border: '1px solid var(--border-bright)',
          borderRadius: 8, color: 'var(--text-primary)',
          fontSize: 14, outline: 'none',
        }}
      />
    </div>
  )
}
