import React, { useState, useEffect } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Settings, Bell, PlusSquare, Mic } from 'lucide-react'
import Timeline from './Timeline'
import Sidebar from './Sidebar'
import VoiceModal from './VoiceModal'
import TaskInputModal from './TaskInputModal'
import AuthPage from './AuthPage'
import OnboardingPage from './OnboardingPage'
import SettingsPage from './SettingsPage'
import { getToken, getProfile, getTodaySchedule, generateSchedule, toBackendProfile } from './api'

export default function App() {
  // --- Auth / onboarding state ---------------------------------------------
  const [authUser, setAuthUser]       = useState(null)  // { user_id, username, is_onboarded }
  const [appPhase, setAppPhase]       = useState('loading') // loading|auth|onboarding|app

  // --- Scheduler state -----------------------------------------------------
  const [showVoice, setShowVoice]     = useState(false)
  const [showInput, setShowInput]     = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [tasks, setTasks]             = useState([])
  const [profile, setProfile]         = useState({ name: '', focusScore: 0, focusPeak: '', avgFocusMins: 0, burnoutRisk: 'Low' })
  const [stats, setStats]             = useState([])
  const [dayLabel, setDayLabel]       = useState('')
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState(null)

  // --- Bootstrap on mount --------------------------------------------------
  useEffect(() => {
    const token = getToken()
    if (!token) { setAppPhase('auth'); return }

    // Token exists — restore session. We don't store user meta in localStorage,
    // so we'll derive onboarded status from whether /profile/ returns a profile.
    bootstrap()
  }, [])

  async function bootstrap() {
    setLoading(true)
    setError(null)
    try {
      const profileData = await getProfile()
      // If getProfile() succeeds, user is onboarded
      const existing = await getTodaySchedule()
      if (existing) {
        setProfile({ ...profileData, focusScore: existing.focusScore, burnoutRisk: existing.burnoutRisk })
        setTasks(existing.tasks)
        setStats(existing.stats)
        setDayLabel(existing.dayLabel)
      } else {
        setProfile(profileData)
        setDayLabel(new Date().toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' }))
      }
      setAppPhase('app')
    } catch (err) {
      if (err.message.includes('Profile not found') || err.message.includes('onboarding')) {
        // Logged in but not onboarded yet
        setAppPhase('onboarding')
      } else if (err.message.includes('Session expired')) {
        setAppPhase('auth')
      } else {
        setError("Couldn't reach the backend — is it running at http://localhost:8000?")
        setAppPhase('app')
      }
    } finally {
      setLoading(false)
    }
  }

  // Called by AuthPage after login or register
  function handleAuth(result) {
    setAuthUser(result)
    if (!result.is_onboarded) {
      setAppPhase('onboarding')
    } else {
      bootstrap()
    }
  }

  // Called by OnboardingPage after saving answers
  function handleOnboardingComplete() {
    bootstrap()
  }

  // Called by VoiceModal or TaskInputModal with raw snake_case tasks
  async function handleScheduleGenerated(rawTasks) {
    try {
      const backendProfile = toBackendProfile(profile)
      const result = await generateSchedule(rawTasks, backendProfile, dayLabel || undefined)
      setTasks(result.tasks)
      setStats(result.stats)
      setDayLabel(result.dayLabel)
      setProfile(prev => ({ ...prev, focusScore: result.focusScore, burnoutRisk: result.burnoutRisk }))
    } catch (err) {
      setError(`Couldn't generate schedule: ${err.message}`)
    } finally {
      setShowVoice(false)
      setShowInput(false)
    }
  }

  // --- Render phases -------------------------------------------------------
  if (appPhase === 'loading') return <LoadingScreen />
  if (appPhase === 'auth')    return <AuthPage onAuth={handleAuth} />
  if (appPhase === 'onboarding') return <OnboardingPage onComplete={handleOnboardingComplete} />

  // --- Main scheduler UI ---------------------------------------------------
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top bar */}
      <header style={{
        height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 28px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(135deg, var(--purple), var(--teal))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CalendarDays size={14} color="#fff" />
          </div>
          <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.01em' }}>ScheduleAI</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button style={{ padding: 6, color: 'var(--text-muted)' }}><ChevronLeft size={16} /></button>
          <span style={{ fontSize: 13, fontWeight: 500 }}>{dayLabel}</span>
          <button style={{ padding: 6, color: 'var(--text-muted)' }}><ChevronRight size={16} /></button>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          {/* Add tasks button */}
          <button
            onClick={() => setShowInput(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '7px 12px', borderRadius: 8,
              background: 'var(--purple)', color: '#fff', fontSize: 12, fontWeight: 500,
            }}
          >
            <PlusSquare size={14} /> Add tasks
          </button>
          <button
            onClick={() => setShowVoice(true)}
            style={{ padding: 8, color: 'var(--text-muted)', borderRadius: 8 }}
          >
            <Mic size={17} />
          </button>
          <button style={{ padding: 8, color: 'var(--text-muted)', borderRadius: 8 }}>
            <Bell size={17} />
          </button>
          <button
            onClick={() => setShowSettings(true)}
            style={{ padding: 8, color: 'var(--text-muted)', borderRadius: 8 }}
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div style={{
          padding: '10px 28px', background: 'rgba(232,93,107,0.12)',
          borderBottom: '1px solid rgba(232,93,107,0.3)', color: '#E85D6B', fontSize: 13,
        }}>
          {error}
        </div>
      )}

      {/* Main layout */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ padding: '20px 16px 20px 20px', overflowY: 'auto', flexShrink: 0 }}>
          <Sidebar
            profile={profile}
            stats={stats}
            onVoiceInput={() => setShowVoice(true)}
            onTextInput={() => setShowInput(true)}
          />
        </div>

        <main style={{ flex: 1, overflowY: 'auto', padding: '20px 28px 40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <h1 style={{ fontSize: 18, fontWeight: 500 }}>Today's schedule</h1>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                {loading ? 'Loading…' : `${tasks.filter(t => t.category !== 'break').length} tasks · AI-optimised for your focus pattern`}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { color: 'var(--purple)', label: 'Study' },
                { color: 'var(--teal)',   label: 'Health' },
                { color: 'var(--amber)', label: 'Project' },
              ].map(l => (
                <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: l.color }} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{l.label}</span>
                </div>
              ))}
            </div>
          </div>

          {!loading && tasks.length === 0 && !error && (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>📅</div>
              <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>No schedule yet</div>
              <div style={{ fontSize: 12 }}>
                Click <strong>Add tasks</strong> or the mic icon to build today's schedule
              </div>
            </div>
          )}

          <Timeline tasks={tasks} />
        </main>
      </div>

      {/* Modals */}
      {showVoice && (
        <VoiceModal onClose={() => setShowVoice(false)} onScheduleGenerated={handleScheduleGenerated} />
      )}
      {showInput && (
        <TaskInputModal onClose={() => setShowInput(false)} onScheduleGenerated={handleScheduleGenerated} />
      )}
      {showSettings && (
        <SettingsPage
          onClose={() => setShowSettings(false)}
          onSaved={() => bootstrap()}
          onLogout={() => { setAppPhase('auth'); setTasks([]); setStats([]) }}
        />
      )}
    </div>
  )
}

function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)', color: 'var(--text-muted)', fontSize: 13,
    }}>
      Loading…
    </div>
  )
}
