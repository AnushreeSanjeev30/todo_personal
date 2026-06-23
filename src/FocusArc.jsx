import React, { useEffect, useRef } from 'react'

export default function FocusArc({ score = 78, peakWindow = '8 AM – 11 AM' }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const W = canvas.width, H = canvas.height
    const cx = W / 2, cy = H - 10
    const R = H - 20

    let frame = 0
    let animId

    function draw() {
      ctx.clearRect(0, 0, W, H)
      const t = frame / 60

      // Background arc
      ctx.beginPath()
      ctx.arc(cx, cy, R, Math.PI, 0)
      ctx.lineWidth = 6
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'
      ctx.lineCap = 'round'
      ctx.stroke()

      // Filled arc up to score
      const endAngle = Math.PI + (score / 100) * Math.PI
      const grad = ctx.createLinearGradient(cx - R, cy, cx + R, cy)
      grad.addColorStop(0, '#3D3680')
      grad.addColorStop(0.5, '#7C6BEF')
      grad.addColorStop(1, '#1DB88A')
      ctx.beginPath()
      ctx.arc(cx, cy, R, Math.PI, endAngle)
      ctx.lineWidth = 6
      ctx.strokeStyle = grad
      ctx.lineCap = 'round'
      ctx.stroke()

      // Pulsing dot at score tip
      const dotAngle = Math.PI + (score / 100) * Math.PI
      const dx = cx + R * Math.cos(dotAngle)
      const dy = cy + R * Math.sin(dotAngle)
      const pulse = 3 + Math.sin(t * 2) * 1.5
      ctx.beginPath()
      ctx.arc(dx, dy, pulse + 4, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(124,107,239,0.25)'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(dx, dy, pulse, 0, Math.PI * 2)
      ctx.fillStyle = '#7C6BEF'
      ctx.fill()

      frame++
      animId = requestAnimationFrame(draw)
    }

    draw()
    return () => cancelAnimationFrame(animId)
  }, [score])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <canvas ref={canvasRef} width={160} height={90} style={{ display: 'block' }} />
      <div style={{ textAlign: 'center', marginTop: -4 }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 28, fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1 }}>
          {score}<span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>%</span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>focus score</div>
        <div style={{ fontSize: 11, color: 'var(--purple)', marginTop: 2 }}>peak {peakWindow}</div>
      </div>
    </div>
  )
}
