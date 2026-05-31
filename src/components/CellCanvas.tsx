import { useRef, useEffect, useCallback } from 'react'
import { useSimulationStore, type Bubble } from '@/hooks/useSimulationStore'

const CELL_WALL_COLOR = '#4a5568'
const ANODE_COLOR = '#5a6577'
const ANODE_TOP_COLOR = '#3d4759'
const CATHODE_COLOR = '#2d3748'
const METAL_COLOR = '#c0c0c0'
const ELECTROLYTE_TOP = '#e8913a'
const ELECTROLYTE_BOT = '#b45309'
const CRUST_COLOR = '#78716c'
const BUBBLE_COLOR = 'rgba(255, 165, 50, 0.55)'
const AE_GLOW_COLOR = 'rgba(255, 107, 53, 0.4)'
const LABEL_COLOR = '#a0aec0'

interface CellDimensions {
  x: number
  y: number
  w: number
  h: number
  wallThick: number
  anodeW: number
  anodeH: number
  anodeGap: number
  cathodeH: number
  metalH: number
  electrolyteH: number
  crustH: number
}

function getCellDims(cw: number, ch: number): CellDimensions {
  const w = cw * 0.85
  const h = ch * 0.8
  const x = (cw - w) / 2
  const y = (ch - h) / 2
  const wallThick = Math.max(4, w * 0.02)
  const anodeW = w * 0.18
  const anodeH = h * 0.22
  const anodeGap = w * 0.04
  const cathodeH = h * 0.06
  const metalH = h * 0.1
  const electrolyteH = h * 0.38
  const crustH = h * 0.08
  return { x, y, w, h, wallThick, anodeW, anodeH, anodeGap, cathodeH, metalH, electrolyteH, crustH }
}

function drawCellStructure(ctx: CanvasRenderingContext2D, d: CellDimensions, isAnodeEffect: boolean, time: number) {
  const wallGrad = ctx.createLinearGradient(d.x, d.y, d.x + d.w, d.y)
  wallGrad.addColorStop(0, CELL_WALL_COLOR)
  wallGrad.addColorStop(0.5, '#6b7280')
  wallGrad.addColorStop(1, CELL_WALL_COLOR)
  ctx.fillStyle = wallGrad
  ctx.fillRect(d.x, d.y + d.crustH, d.wallThick, d.h - d.crustH)
  ctx.fillRect(d.x + d.w - d.wallThick, d.y + d.crustH, d.wallThick, d.h - d.crustH)
  ctx.fillRect(d.x, d.y + d.h - d.wallThick, d.w, d.wallThick)

  const crustGrad = ctx.createLinearGradient(d.x, d.y, d.x, d.y + d.crustH)
  crustGrad.addColorStop(0, '#92857a')
  crustGrad.addColorStop(1, CRUST_COLOR)
  ctx.fillStyle = crustGrad
  ctx.fillRect(d.x, d.y, d.w, d.crustH)

  const innerX = d.x + d.wallThick
  const innerW = d.w - d.wallThick * 2
  const electrolyteTop = d.y + d.crustH + d.anodeH * 0.15
  const electrolyteBot = electrolyteTop + d.electrolyteH

  const elecGrad = ctx.createLinearGradient(innerX, electrolyteTop, innerX, electrolyteBot)
  elecGrad.addColorStop(0, ELECTROLYTE_TOP)
  elecGrad.addColorStop(0.6, '#d97706')
  elecGrad.addColorStop(1, ELECTROLYTE_BOT)
  ctx.fillStyle = elecGrad
  ctx.fillRect(innerX, electrolyteTop, innerW, d.electrolyteH)

  if (isAnodeEffect) {
    const flashIntensity = 0.3 + 0.2 * Math.sin(time * 10)
    ctx.fillStyle = `rgba(255, 80, 30, ${flashIntensity})`
    ctx.fillRect(innerX, electrolyteTop, innerW, d.electrolyteH)
  }

  const metalTop = electrolyteBot
  const metalGrad = ctx.createLinearGradient(innerX, metalTop, innerX, metalTop + d.metalH)
  metalGrad.addColorStop(0, '#d4d4d8')
  metalGrad.addColorStop(0.5, METAL_COLOR)
  metalGrad.addColorStop(1, '#9ca3af')
  ctx.fillStyle = metalGrad
  ctx.fillRect(innerX, metalTop, innerW, d.metalH)

  const cathodeTop = metalTop + d.metalH
  ctx.fillStyle = CATHODE_COLOR
  ctx.fillRect(innerX, cathodeTop, innerW, d.cathodeH)

  const anodeCount = Math.floor(innerW / (d.anodeW + d.anodeGap))
  const totalAnodesW = anodeCount * d.anodeW + (anodeCount - 1) * d.anodeGap
  const startX = innerX + (innerW - totalAnodesW) / 2
  const anodeTop = d.y + d.crustH * 0.3

  for (let i = 0; i < anodeCount; i++) {
    const ax = startX + i * (d.anodeW + d.anodeGap)
    const anodeGrad = ctx.createLinearGradient(ax, anodeTop, ax + d.anodeW, anodeTop + d.anodeH)
    anodeGrad.addColorStop(0, ANODE_TOP_COLOR)
    anodeGrad.addColorStop(0.3, ANODE_COLOR)
    anodeGrad.addColorStop(1, ANODE_TOP_COLOR)
    ctx.fillStyle = anodeGrad
    ctx.fillRect(ax, anodeTop, d.anodeW, d.anodeH)

    ctx.fillStyle = '#4a5568'
    ctx.fillRect(ax + d.anodeW * 0.15, anodeTop - d.crustH * 0.5, d.anodeW * 0.7, d.crustH * 0.5 + 2)

    if (isAnodeEffect) {
      const glowIntensity = 0.4 + 0.3 * Math.sin(time * 12 + i)
      ctx.fillStyle = `rgba(255, 100, 30, ${glowIntensity})`
      ctx.fillRect(ax - 2, anodeTop + d.anodeH - 4, d.anodeW + 4, 8)
    }
  }

  ctx.fillStyle = LABEL_COLOR
  ctx.font = `${Math.max(10, d.w * 0.025)}px Oxanium, sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText('阳极 (Carbon Anode)', d.x + d.w / 2, anodeTop + d.anodeH / 2 + 4)

  const cathodeCenterY = cathodeTop + d.cathodeH / 2 + 4
  ctx.fillText('阴极 (Cathode)', d.x + d.w / 2, cathodeCenterY)

  ctx.fillText('熔盐电解质 (Na₃AlF₆)', d.x + d.w / 2, electrolyteTop + d.electrolyteH * 0.5)
  ctx.fillText('液态铝 (Al)', d.x + d.w / 2, metalTop + d.metalH / 2 + 4)
}

function drawBubbles(ctx: CanvasRenderingContext2D, d: CellDimensions, bubbles: Bubble[], time: number) {
  const innerX = d.x + d.wallThick
  const innerW = d.w - d.wallThick * 2
  const anodeCount = Math.floor(innerW / (d.anodeW + d.anodeGap))
  const totalAnodesW = anodeCount * d.anodeW + (anodeCount - 1) * d.anodeGap
  const startX = innerX + (innerW - totalAnodesW) / 2
  const anodeTop = d.y + d.crustH * 0.3
  const anodeBottom = anodeTop + d.anodeH
  const electrolyteTop = d.y + d.crustH + d.anodeH * 0.15
  const electrolyteBot = electrolyteTop + d.electrolyteH

  for (const bubble of bubbles) {
    const bx = innerX + bubble.x * innerW
    const by = anodeBottom + (electrolyteBot - anodeBottom) * (1 - bubble.y)
    const radius = Math.max(1, bubble.size)

    const wobbleX = Math.sin(bubble.wobble + time * bubble.wobbleSpeed) * 3

    ctx.beginPath()
    ctx.arc(bx + wobbleX, by, radius, 0, Math.PI * 2)
    ctx.fillStyle = BUBBLE_COLOR
    ctx.globalAlpha = bubble.opacity
    ctx.fill()

    ctx.beginPath()
    ctx.arc(bx + wobbleX - radius * 0.3, by - radius * 0.3, radius * 0.25, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 220, 150, 0.4)'
    ctx.fill()

    ctx.globalAlpha = 1
  }
}

function drawAnodeEffectGlow(ctx: CanvasRenderingContext2D, d: CellDimensions, time: number) {
  const innerX = d.x + d.wallThick
  const innerW = d.w - d.wallThick * 2
  const anodeBottom = d.y + d.crustH * 0.3 + d.anodeH
  const pulse = 0.3 + 0.2 * Math.sin(time * 8)

  const glowGrad = ctx.createRadialGradient(
    innerX + innerW / 2,
    anodeBottom,
    10,
    innerX + innerW / 2,
    anodeBottom + 40,
    innerW * 0.6
  )
  glowGrad.addColorStop(0, `rgba(255, 107, 53, ${pulse})`)
  glowGrad.addColorStop(0.5, `rgba(255, 60, 20, ${pulse * 0.5})`)
  glowGrad.addColorStop(1, 'rgba(255, 60, 20, 0)')
  ctx.fillStyle = glowGrad
  ctx.fillRect(d.x, d.y, d.w, d.h)
}

function drawCurrentFlowLines(ctx: CanvasRenderingContext2D, d: CellDimensions, time: number, currentKA: number) {
  const innerX = d.x + d.wallThick
  const innerW = d.w - d.wallThick * 2
  const anodeCount = Math.floor(innerW / (d.anodeW + d.anodeGap))
  const totalAnodesW = anodeCount * d.anodeW + (anodeCount - 1) * d.anodeGap
  const startX = innerX + (innerW - totalAnodesW) / 2
  const anodeBottom = d.y + d.crustH * 0.3 + d.anodeH
  const cathodeTop = d.y + d.h - d.wallThick - d.cathodeH

  ctx.strokeStyle = 'rgba(79, 195, 247, 0.15)'
  ctx.lineWidth = 1.5
  const lineCount = Math.min(anodeCount, 4)

  for (let i = 0; i < lineCount; i++) {
    const ax = startX + i * (d.anodeW + d.anodeGap) + d.anodeW / 2
    const offset = (time * 50 * (currentKA / 300)) % (cathodeTop - anodeBottom)

    for (let j = 0; j < 3; j++) {
      const dotY = anodeBottom + (offset + j * (cathodeTop - anodeBottom) / 3) % (cathodeTop - anodeBottom)
      ctx.beginPath()
      ctx.moveTo(ax + Math.sin(dotY * 0.02 + time) * 5, dotY)
      ctx.lineTo(ax + Math.sin((dotY + 8) * 0.02 + time) * 5, dotY + 8)
      ctx.stroke()
    }
  }
}

export default function CellCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)
  const lastTimeRef = useRef<number>(0)

  const bubbles = useSimulationStore((s) => s.bubbles)
  const isAnodeEffect = useSimulationStore((s) => s.isAnodeEffect)
  const isRunning = useSimulationStore((s) => s.isRunning)
  const currentKA = useSimulationStore((s) => s.currentKA)
  const simulationTime = useSimulationStore((s) => s.simulationTime)
  const tick = useSimulationStore((s) => s.tick)

  const draw = useCallback(
    (timestamp: number) => {
      const canvas = canvasRef.current
      if (!canvas) return

      const dt = lastTimeRef.current ? Math.min((timestamp - lastTimeRef.current) / 1000, 0.1) : 0
      lastTimeRef.current = timestamp

      if (isRunning) {
        tick(dt)
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      ctx.scale(dpr, dpr)

      const cw = rect.width
      const ch = rect.height

      ctx.clearRect(0, 0, cw, ch)

      const bgGrad = ctx.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw * 0.7)
      bgGrad.addColorStop(0, '#1e2433')
      bgGrad.addColorStop(1, '#0f1219')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, cw, ch)

      const d = getCellDims(cw, ch)

      drawCurrentFlowLines(ctx, d, simulationTime, currentKA)
      drawCellStructure(ctx, d, isAnodeEffect, simulationTime)
      drawBubbles(ctx, d, bubbles, simulationTime)

      if (isAnodeEffect) {
        drawAnodeEffectGlow(ctx, d, simulationTime)

        ctx.fillStyle = '#ff6b35'
        ctx.font = `bold ${Math.max(14, d.w * 0.035)}px Oxanium, sans-serif`
        ctx.textAlign = 'center'
        const flashAlpha = 0.7 + 0.3 * Math.sin(simulationTime * 6)
        ctx.globalAlpha = flashAlpha
        ctx.fillText('⚡ 阳极效应 ANODE EFFECT ⚡', d.x + d.w / 2, d.y - 10)
        ctx.globalAlpha = 1
      }

      ctx.fillStyle = 'rgba(160, 174, 192, 0.4)'
      ctx.font = `${Math.max(9, d.w * 0.02)}px Oxanium, sans-serif`
      ctx.textAlign = 'left'
      ctx.fillText(`t = ${simulationTime.toFixed(1)}s`, 10, ch - 10)

      animRef.current = requestAnimationFrame(draw)
    },
    [isRunning, bubbles, isAnodeEffect, currentKA, simulationTime, tick]
  )

  useEffect(() => {
    animRef.current = requestAnimationFrame(draw)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [draw])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full rounded-xl"
      style={{ display: 'block' }}
    />
  )
}
