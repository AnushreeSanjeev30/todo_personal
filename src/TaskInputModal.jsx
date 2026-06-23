import React, { useState, useRef } from 'react'
import { X, GripVertical, Trash2, Plus, Zap, ArrowRight } from 'lucide-react'
import { extractTasks } from './api'

const CATEGORY_COLORS = {
  study: 'var(--purple)',
  health: 'var(--teal)',
  work: 'var(--amber)',
  personal: '#60A5FA',
  projects: '#F472B6',
  fixed: 'var(--teal)',
  break: 'var(--border)',
}

const PRIORITY_DOTS = {
  critical: '#E85D6B',
  high: '#F59E0B',
  medium: 'var(--teal)',
  low: 'var(--border)',
}

export default function TaskInputModal({ onClose, onScheduleGenerated }) {
  const [text, setText] = useState('')
  const [tasks, setTasks] = useState([]) // extracted + editable tasks
  const [phase, setPhase] = useState('input') // input | extracted | building | error
  const [error, setError] = useState('')
  const [dragIdx, setDragIdx] = useState(null)
  const [overIdx, setOverIdx] = useState(null)
  const textareaRef = useRef(null)

  // --- Extraction -----------------------------------------------------------

  async function handleExtract() {
    if (!text.trim()) { setError('Please describe your tasks first.'); return }
    setError('')
    setPhase('extracting')
    try {
      const result = await extractTasks(text.trim())
      // Flatten to editable objects
      setTasks(result.tasks.map((t, i) => ({ ...t, _id: i })))
      setPhase('extracted')
    } catch (err) {
      setError(err.message)
      setPhase('input')
    }
  }

  // --- Inline edit ----------------------------------------------------------

  function updateTask(id, field, value) {
    setTasks(ts => ts.map(t => t._id === id ? { ...t, [field]: value } : t))
  }

  function removeTask(id) {
    setTasks(ts => ts.filter(t => t._id !== id))
  }

  function addTask() {
    const newId = Date.now()
    setTasks(ts => [...ts, {
      _id: newId,
      title: '',
      category: 'study',
      priority: 'medium',
      estimatedMins: 60,
      tags: [],
      icon: '📝',
      deadlineToday: false,
      _raw: null,
    }])
  }

  // --- Drag to reorder ------------------------------------------------------

  function onDragStart(e, idx) {
    setDragIdx(idx)
    e.dataTransfer.effectAllowed = 'move'
  }

  function onDragOver(e, idx) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setOverIdx(idx)
  }

  function onDrop(e, idx) {
    e.preventDefault()
    if (dragIdx === null || dragIdx === idx) { setDragIdx(null); setOverIdx(null); return }
    const reordered = [...tasks]
    const [moved] = reordered.splice(dragIdx, 1)
    reordered.splice(idx, 0, moved)
    setTasks(reordered)
    setDragIdx(null)
    setOverIdx(null)
  }

  function onDragEnd() {
    setDragIdx(null)
    setOverIdx(null)
  }

  // --- Build schedule -------------------------------------------------------

  async function handleBuild() {
    if (tasks.length === 0) { setError('Add at least one task.'); return }
    setPhase('building')
    try {
      // Rebuild _raw for any manually edited tasks
      const rawTasks = tasks.map(t => t._raw || {
        title: t.title || 'Untitled task',
        category: t.category,
        priority: t.priority,
        estimated_mins: t.estimatedMins,
        fixed_start_hour: null,
        fixed_start_min: null,
        tags: t.tags || [],
        icon: t.icon || '📝',
        deadline_today: t.deadlineToday || false,
      })
      await onScheduleGenerated(rawTasks)
    } catch (err) {
      setError(err.message)
      setPhase('extracted')
    }
  }

  // --- Render ---------------------------------------------------------------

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
          padding: 28, width: 540, maxWidth: '95vw', maxHeight: '90vh',
          display: 'flex', flexDirection: 'column', gap: 18,
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 500 }}>
              {phase === 'input' || phase === 'extracting' ? 'Add your tasks' : 'Review & reorder'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {phase === 'input' || phase === 'extracting'
                ? 'Describe your day — AI will extract the tasks'
                : 'Drag to reorder • click to edit • then build your schedule'}
            </div>
          </div>
          <button onClick={onClose} style={{ color: 'var(--text-muted)', padding: 4, borderRadius: 6 }}>
            <X size={18} />
          </button>
        </div>

        {/* === INPUT PHASE === */}
        {(phase === 'input' || phase === 'extracting') && (
          <>
            <textarea
              ref={textareaRef}
              value={text}
              onChange={e => { setText(e.target.value); setError('') }}
              placeholder={
                'Describe your day naturally, e.g.\n\n"I need to finish my DBMS assignment today, gym at 6 PM, Goldman Sachs OA prep for 2 hours, and a project meeting at 2 PM."'
              }
              rows={6}
              style={{
                background: 'var(--bg-raised)',
                border: '1px solid var(--border-bright)',
                borderRadius: 10, padding: '12px 14px',
                color: 'var(--text-primary)', fontSize: 14,
                resize: 'vertical', lineHeight: 1.6,
                fontFamily: 'inherit',
              }}
            />
            {error && <ErrorBox msg={error} />}
            <button
              onClick={handleExtract}
              disabled={phase === 'extracting'}
              style={{
                padding: '12px', borderRadius: 'var(--radius-md)',
                background: phase === 'extracting' ? 'var(--bg-raised)' : 'var(--purple)',
                color: phase === 'extracting' ? 'var(--text-muted)' : '#fff',
                fontSize: 14, fontWeight: 500,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                cursor: phase === 'extracting' ? 'not-allowed' : 'pointer',
              }}
            >
              <Zap size={15} />
              {phase === 'extracting' ? 'Extracting with AI…' : 'Extract tasks with AI'}
            </button>
          </>
        )}

        {/* === EXTRACTED / EDIT PHASE === */}
        {(phase === 'extracted' || phase === 'building') && (
          <>
            {/* Back to text */}
            <button
              onClick={() => setPhase('input')}
              style={{
                alignSelf: 'flex-start', fontSize: 12, color: 'var(--text-muted)',
                background: 'none', padding: '4px 0', cursor: 'pointer',
              }}
            >
              ← Edit description
            </button>

            {/* Task list — drag to reorder */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {tasks.map((task, idx) => (
                <div
                  key={task._id}
                  draggable
                  onDragStart={e => onDragStart(e, idx)}
                  onDragOver={e => onDragOver(e, idx)}
                  onDrop={e => onDrop(e, idx)}
                  onDragEnd={onDragEnd}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '10px 12px', borderRadius: 10,
                    background: overIdx === idx ? 'rgba(124,107,239,0.08)' : 'var(--bg-raised)',
                    border: `1px solid ${overIdx === idx ? 'var(--purple)' : 'var(--border)'}`,
                    opacity: dragIdx === idx ? 0.4 : 1,
                    transition: 'all 0.15s',
                    cursor: 'grab',
                  }}
                >
                  {/* Drag handle */}
                  <div style={{ color: 'var(--border-bright)', flexShrink: 0, cursor: 'grab' }}>
                    <GripVertical size={16} />
                  </div>

                  {/* Priority dot */}
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                    background: PRIORITY_DOTS[task.priority] || 'var(--border)',
                  }} />

                  {/* Editable title */}
                  <input
                    value={task.title}
                    onChange={e => updateTask(task._id, 'title', e.target.value)}
                    style={{
                      flex: 1, background: 'transparent', border: 'none',
                      color: 'var(--text-primary)', fontSize: 13, fontWeight: 500,
                      outline: 'none', minWidth: 0,
                    }}
                    placeholder="Task title"
                  />

                  {/* Category badge */}
                  <select
                    value={task.category}
                    onChange={e => updateTask(task._id, 'category', e.target.value)}
                    style={{
                      background: 'var(--bg-surface)', border: '1px solid var(--border)',
                      borderRadius: 6, color: CATEGORY_COLORS[task.category] || 'var(--text-muted)',
                      fontSize: 11, padding: '3px 6px', cursor: 'pointer',
                    }}
                  >
                    {['study', 'health', 'work', 'personal', 'projects', 'fixed'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>

                  {/* Duration */}
                  <select
                    value={task.estimatedMins}
                    onChange={e => updateTask(task._id, 'estimatedMins', Number(e.target.value))}
                    style={{
                      background: 'var(--bg-surface)', border: '1px solid var(--border)',
                      borderRadius: 6, color: 'var(--text-muted)', fontSize: 11,
                      padding: '3px 6px', cursor: 'pointer',
                    }}
                  >
                    {[15, 30, 45, 60, 90, 120, 150, 180].map(m => (
                      <option key={m} value={m}>{m < 60 ? `${m}m` : `${m / 60}h`}</option>
                    ))}
                  </select>

                  {/* Priority */}
                  <select
                    value={task.priority}
                    onChange={e => updateTask(task._id, 'priority', e.target.value)}
                    style={{
                      background: 'var(--bg-surface)', border: '1px solid var(--border)',
                      borderRadius: 6, color: PRIORITY_DOTS[task.priority] || 'var(--text-muted)',
                      fontSize: 11, padding: '3px 6px', cursor: 'pointer',
                    }}
                  >
                    {['critical', 'high', 'medium', 'low'].map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>

                  {/* Delete */}
                  <button
                    onClick={() => removeTask(task._id)}
                    style={{ color: 'var(--text-muted)', padding: 4, borderRadius: 6, flexShrink: 0 }}
                    onMouseEnter={e => e.currentTarget.style.color = '#E85D6B'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add task manually */}
            <button
              onClick={addTask}
              style={{
                padding: '9px', borderRadius: 8,
                background: 'var(--bg-raised)', border: '1px dashed var(--border-bright)',
                color: 'var(--text-muted)', fontSize: 13,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                cursor: 'pointer', transition: 'all 0.15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--purple)'; e.currentTarget.style.color = 'var(--purple)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-bright)'; e.currentTarget.style.color = 'var(--text-muted)' }}
            >
              <Plus size={14} /> Add task manually
            </button>

            {error && <ErrorBox msg={error} />}

            {/* Build schedule */}
            <button
              onClick={handleBuild}
              disabled={phase === 'building'}
              style={{
                padding: '12px', borderRadius: 'var(--radius-md)',
                background: phase === 'building' ? 'var(--bg-raised)' : 'var(--purple)',
                color: phase === 'building' ? 'var(--text-muted)' : '#fff',
                fontSize: 14, fontWeight: 500,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                cursor: phase === 'building' ? 'not-allowed' : 'pointer',
              }}
            >
              <ArrowRight size={15} />
              {phase === 'building' ? 'Building schedule…' : `Build schedule with ${tasks.length} task${tasks.length !== 1 ? 's' : ''}`}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function ErrorBox({ msg }) {
  return (
    <div style={{
      background: 'rgba(232,93,107,0.12)', border: '1px solid rgba(232,93,107,0.3)',
      borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#E85D6B',
    }}>
      {msg}
    </div>
  )
}
