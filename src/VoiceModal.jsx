import React, { useState, useEffect } from 'react'
import { Mic, MicOff, X, Zap } from 'lucide-react'
import { extractTasks } from "./api";
import { ClipboardList } from "lucide-react";
const EXAMPLE_PHRASES = [
  '"Tomorrow I need to finish the DBMS assignment, gym at 6, and prep for the GS OA"',
  '"Add a 2 hour deep work block for Big Data project before noon"',
  '"Schedule project meeting at 3 PM and keep my morning free for study"',
]

export default function VoiceModal({ onClose, onScheduleGenerated }) {
  const [phase, setPhase] = useState('idle') // idle | recording | processing | done | building | error
  const [transcript, setTranscript] = useState('')
  const [parsedTasks, setParsedTasks] = useState([]); // camelCased, for display
  const [errorMsg, setErrorMsg] = useState('')
  const [pulseSize, setPulseSize] = useState(1)

  useEffect(() => {
    if (phase !== 'recording') return
    const id = setInterval(() => setPulseSize(p => p === 1 ? 1.15 : 1), 600)
    return () => clearInterval(id)
  }, [phase])

  async function startRecording() {
    try {
      setPhase("recording");

      // Temporary transcript until speech recognition is added
      const text =
        "Tomorrow I need to complete my DBMS assignment, go to the gym, prepare for Goldman Sachs OA, and attend the project meeting at 2 PM.";

      setTimeout(async () => {
        setPhase("processing");
        try {
          const result = await extractTasks(text);
          setTranscript(text);
          setParsedTasks(result.tasks);
          setPhase("done");
        } catch (err) {
          console.error(err);
          setErrorMsg(err.message || "Task extraction failed.");
          setPhase("error");
        }
      }, 2000);

    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || "Task extraction failed.");
      setPhase("error");
    }
  }

  async function handleBuildSchedule() {
    setPhase("building")
    try {
      // Send the original snake_case task dicts the backend expects.
      const rawTasks = parsedTasks.map(t => t._raw)
      await onScheduleGenerated(rawTasks)
      // onScheduleGenerated (in App.jsx) closes the modal once done.
    } catch (err) {
      console.error(err)
      setErrorMsg(err.message || "Couldn't build the schedule.")
      setPhase("error")
    }
  }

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
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-bright)',
          borderRadius: 'var(--radius-xl)',
          padding: 32, width: 480, maxWidth: '90vw',
          display: 'flex', flexDirection: 'column', gap: 20,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 500 }}>Add tasks by voice</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Describe your day naturally
            </div>
          </div>
          <button onClick={onClose} style={{ color: 'var(--text-muted)', padding: 4, borderRadius: 6 }}>
            <X size={18} />
          </button>
        </div>

        {/* Mic area */}
        {phase !== 'done' && phase !== 'error' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, padding: '16px 0' }}>
            <div style={{ position: 'relative', width: 80, height: 80 }}>
              {phase === 'recording' && (
                <div style={{
                  position: 'absolute', inset: -16,
                  borderRadius: '50%',
                  background: 'rgba(124,107,239,0.15)',
                  transform: `scale(${pulseSize})`,
                  transition: 'transform 0.6s ease',
                }} />
              )}
              <button
                onClick={phase === 'idle' ? startRecording : undefined}
                style={{
                  width: 80, height: 80, borderRadius: '50%',
                  background: phase === 'recording' ? '#7C6BEF' : 'var(--bg-raised)',
                  border: `2px solid ${phase === 'recording' ? 'var(--purple)' : 'var(--border-bright)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: phase === 'recording' ? '#fff' : 'var(--text-secondary)',
                  fontSize: 28, transition: 'all 0.3s',
                  cursor: phase === 'idle' ? 'pointer' : 'default',
                }}
              >
                {phase === 'recording' ? <MicOff size={28} /> : (phase === 'processing' || phase === 'building') ? '⟳' : <Mic size={28} />}
              </button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
              {phase === 'idle' && 'Tap the mic and describe your day'}
              {phase === 'recording' && <span style={{ color: 'var(--purple)' }}>Listening…</span>}
              {phase === 'processing' && <span style={{ color: 'var(--text-muted)' }}>Extracting tasks with AI…</span>}
              {phase === 'building' && <span style={{ color: 'var(--text-muted)' }}>Building your optimized schedule…</span>}
            </div>
            {phase === 'idle' && (
              <div style={{
                background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)',
                padding: '10px 14px', fontSize: 12, color: 'var(--text-muted)',
                fontStyle: 'italic', lineHeight: 1.6,
              }}>
                {EXAMPLE_PHRASES[0]}
              </div>
            )}
          </div>
        )}

        {/* Error state */}
        {phase === 'error' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{
              background: 'rgba(232,93,107,0.1)', border: '1px solid rgba(232,93,107,0.3)',
              borderRadius: 'var(--radius-md)', padding: '12px 14px',
              fontSize: 13, color: '#E85D6B',
            }}>
              {errorMsg}
            </div>
            <button
              onClick={() => { setErrorMsg(''); setPhase('idle') }}
              style={{
                padding: '12px', borderRadius: 'var(--radius-md)',
                background: 'var(--bg-raised)', border: '1px solid var(--border-bright)',
                color: 'var(--text-primary)', fontSize: 14, fontWeight: 500,
              }}
            >
              Try again
            </button>
          </div>
        )}

        {/* Parsed tasks */}
        {phase === 'done' && (
          <>
            <div style={{
              background: 'var(--bg-raised)', borderRadius: 'var(--radius-md)', padding: '10px 14px',
              fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, fontStyle: 'italic',
            }}>
              "{transcript}"
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Zap size={12} color="var(--purple)" />
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--purple)' }}>
                  {parsedTasks.length} task{parsedTasks.length !== 1 ? 's' : ''} extracted
                </span>
              </div>
              {parsedTasks.map((task, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                  background: 'var(--bg-raised)', borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                }}>
                  <span style={{ fontSize: 16 }}>{<ClipboardList size={16} />}</span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{task.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{task.priority} • {task.category}</div>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={handleBuildSchedule}
              style={{
                padding: '12px', borderRadius: 'var(--radius-md)',
                background: 'var(--purple)', color: '#fff', fontSize: 14, fontWeight: 500,
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              Build schedule with AI
            </button>
          </>
        )}
      </div>
    </div>
  )
}
