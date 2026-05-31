import { useRef, useEffect, useCallback, useState } from 'react'
import { useSimulationStore, type VoltagePoint } from '@/hooks/useSimulationStore'

const COLORS = {
  background: '#0f1219',
  grid: 'rgba(160, 174, 192, 0.1)',
  gridBold: 'rgba(160, 174, 192, 0.2)',
  axis: 'rgba(160, 174, 192, 0.5)',
  voltageLine: '#4fc3f7',
  voltageArea: 'rgba(79, 195, 247, 0.15)',
  aeLine: '#ff6b35',
  aeArea: 'rgba(255, 107, 53, 0.2)',
  aeFlash: 'rgba(255, 107, 53, 0.4)',
  threshold: 'rgba(255, 107, 53, 0.3)',
  label: '#a0aec0',
  valueNormal: '#4fc3f7',
  valueHigh: '#ff6b35',
  avgLine: 'rgba(102, 187, 106, 0.5)',
} as const

interface ChartDimensions {
  padding: { top: number; right: number; bottom: number; left: number }
  chartW: number
  chartH: number
  chartX: number
  chartY: number
}

function getChartDims(cw: number, ch: number): ChartDimensions {
  const padding = { top: 40, right: 60, bottom: 40, left: 50 }
  return {
    padding,
    chartW: cw - padding.left - padding.right,
    chartH: ch - padding.top - padding.bottom,
    chartX: padding.left,
    chartY: padding.top,
  }
}

function getVoltageRange(history: VoltagePoint[]): { min: number; max: number } {
  if (history.length === 0) return { min: 2, max: 6 }

  const voltages = history.map((p) => p.voltage)
  const hasAE = history.some((p) => p.isAnodeEffect)

  let min = Math.min(...voltages)
  let max = Math.max(...voltages)

  if (hasAE) {
    min = Math.min(min, 2)
    max = Math.max(max, 40)
  } else {
    min = Math.floor(min * 0.9 * 10) / 10
    max = Math.ceil(max * 1.1 * 10) / 10
  }

  return { min, max }
}

function drawBackground(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, ch)
  bgGrad.addColorStop(0, '#1a1f2e')
  bgGrad.addColorStop(1, '#0f1219')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, cw, ch)
}

function drawGrid(ctx: CanvasRenderingContext2D, dims: ChartDimensions, vRange: { min: number; max: number }, history: VoltagePoint[]) {
  const { chartX, chartY, chartW, chartH } = dims

  ctx.strokeStyle = COLORS.grid
  ctx.lineWidth = 1

  const vStep = (vRange.max - vRange.min) / 5
  for (let i = 0; i <= 5; i++) {
    const v = vRange.min + vStep * i
    const y = chartY + chartH - (chartH * (v - vRange.min)) / (vRange.max - vRange.min)

    ctx.strokeStyle = i === 0 || i === 5 ? COLORS.gridBold : COLORS.grid
    ctx.beginPath()
    ctx.moveTo(chartX, y)
    ctx.lineTo(chartX + chartW, y)
    ctx.stroke()

    ctx.fillStyle = COLORS.label
    ctx.font = '10px Oxanium, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(`${v.toFixed(1)}V`, chartX - 8, y + 4)
  }

  if (history.length > 0) {
    const tStep = Math.max(10, Math.floor(history.length / 6))
    for (let i = 0; i < history.length; i += tStep) {
      const x = chartX + (chartW * i) / Math.max(history.length - 1, 1)
      ctx.strokeStyle = COLORS.grid
      ctx.beginPath()
      ctx.moveTo(x, chartY)
      ctx.lineTo(x, chartY + chartH)
      ctx.stroke()

      ctx.fillStyle = COLORS.label
      ctx.font = '10px Oxanium, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`${history[i].time.toFixed(0)}s`, x, chartY + chartH + 18)
    }
  }

  ctx.strokeStyle = COLORS.axis
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(chartX, chartY)
  ctx.lineTo(chartX, chartY + chartH)
  ctx.moveTo(chartX, chartY + chartH)
  ctx.lineTo(chartX + chartW, chartY + chartH)
  ctx.stroke()
}

function drawVoltageLine(
  ctx: CanvasRenderingContext2D,
  dims: ChartDimensions,
  vRange: { min: number; max: number },
  history: VoltagePoint[]
) {
  if (history.length < 2) return

  const { chartX, chartY, chartW, chartH } = dims

  ctx.beginPath()
  for (let i = 0; i < history.length; i++) {
    const point = history[i]
    const x = chartX + (chartW * i) / Math.max(history.length - 1, 1)
    const y = chartY + chartH - (chartH * (point.voltage - vRange.min)) / (vRange.max - vRange.min)

    if (i === 0) {
      ctx.moveTo(x, y)
    } else {
      ctx.lineTo(x, y)
    }
  }
  ctx.strokeStyle = COLORS.voltageLine
  ctx.lineWidth = 2
  ctx.stroke()

  const grad = ctx.createLinearGradient(0, chartY, 0, chartY + chartH)
  grad.addColorStop(0, COLORS.voltageArea)
  grad.addColorStop(1, 'rgba(79, 195, 247, 0)')
  ctx.fillStyle = grad

  ctx.beginPath()
  for (let i = 0; i < history.length; i++) {
    const point = history[i]
    const x = chartX + (chartW * i) / Math.max(history.length - 1, 1)
    const y = chartY + chartH - (chartH * (point.voltage - vRange.min)) / (vRange.max - vRange.min)

    if (i === 0) {
      ctx.moveTo(x, chartY + chartH)
      ctx.lineTo(x, y)
    } else {
      ctx.lineTo(x, y)
    }
  }
  ctx.lineTo(chartX + chartW, chartY + chartH)
  ctx.closePath()
  ctx.fill()
}

function drawAnodeEffectHighlights(
  ctx: CanvasRenderingContext2D,
  dims: ChartDimensions,
  vRange: { min: number; max: number },
  history: VoltagePoint[]
) {
  if (history.length < 2) return

  const { chartX, chartY, chartW, chartH } = dims

  let inAE = false
  let startIdx = 0

  for (let i = 0; i < history.length; i++) {
    const point = history[i]

    if (point.isAnodeEffect && !inAE) {
      inAE = true
      startIdx = Math.max(0, i - 1)
    } else if (!point.isAnodeEffect && inAE) {
      inAE = false
      const startX = chartX + (chartW * startIdx) / Math.max(history.length - 1, 1)
      const endX = chartX + (chartW * i) / Math.max(history.length - 1, 1)

      ctx.fillStyle = COLORS.aeArea
      ctx.fillRect(startX, chartY, endX - startX, chartH)
    }
  }

  if (inAE) {
    const startX = chartX + (chartW * startIdx) / Math.max(history.length - 1, 1)
    ctx.fillStyle = COLORS.aeFlash
    ctx.fillRect(startX, chartY, chartX + chartW - startX, chartH)
  }
}

function drawAvgLine(
  ctx: CanvasRenderingContext2D,
  dims: ChartDimensions,
  vRange: { min: number; max: number },
  history: VoltagePoint[]
) {
  if (history.length < 10) return

  const { chartX, chartY, chartW, chartH } = dims
  const avgVoltage = history.reduce((sum, p) => sum + p.voltage, 0) / history.length
  const y = chartY + chartH - (chartH * (avgVoltage - vRange.min)) / (vRange.max - vRange.min)

  ctx.strokeStyle = COLORS.avgLine
  ctx.lineWidth = 1.5
  ctx.setLineDash([5, 5])
  ctx.beginPath()
  ctx.moveTo(chartX, y)
  ctx.lineTo(chartX + chartW, y)
  ctx.stroke()
  ctx.setLineDash([])

  ctx.fillStyle = '#66bb6a'
  ctx.font = '10px Oxanium, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(`AVG ${avgVoltage.toFixed(2)}V`, chartX + 8, y - 4)
}

function drawTitle(ctx: CanvasRenderingContext2D, dims: ChartDimensions, history: VoltagePoint[]) {
  const { chartX, chartW } = dims

  ctx.fillStyle = COLORS.label
  ctx.font = 'bold 12px Oxanium, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('槽电压波动曲线', chartX, 20)

  if (history.length > 0) {
    const latest = history[history.length - 1]
    ctx.fillStyle = latest.isAnodeEffect ? COLORS.valueHigh : COLORS.valueNormal
    ctx.font = 'bold 14px Oxanium, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(`${latest.voltage.toFixed(2)} V`, chartX + chartW, 20)

    ctx.fillStyle = COLORS.label
    ctx.font = '10px Oxanium, sans-serif'
    ctx.fillText(`数据点: ${history.length}`, chartX + chartW, 35)
  }
}

function drawLegend(ctx: CanvasRenderingContext2D, dims: ChartDimensions) {
  const { chartX, chartW } = dims
  const legendX = chartX + chartW - 180

  ctx.fillStyle = COLORS.voltageLine
  ctx.fillRect(legendX, 8, 20, 3)
  ctx.fillStyle = COLORS.label
  ctx.font = '10px Oxanium, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('槽电压', legendX + 25, 12)

  ctx.fillStyle = COLORS.aeLine
  ctx.fillRect(legendX + 80, 8, 20, 3)
  ctx.fillStyle = COLORS.label
  ctx.fillText('阳极效应', legendX + 105, 12)
}

export default function VoltageChart() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  const voltageHistory = useSimulationStore((s) => s.voltageHistory)
  const isAnodeEffect = useSimulationStore((s) => s.isAnodeEffect)
  const [dimensions, setDimensions] = useState({ width: 600, height: 250 })

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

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
    drawBackground(ctx, cw, ch)

    const dims = getChartDims(cw, ch)
    const vRange = getVoltageRange(voltageHistory)

    drawGrid(ctx, dims, vRange, voltageHistory)
    drawAnodeEffectHighlights(ctx, dims, vRange, voltageHistory)
    drawVoltageLine(ctx, dims, vRange, voltageHistory)
    drawAvgLine(ctx, dims, vRange, voltageHistory)
    drawTitle(ctx, dims, voltageHistory)
    drawLegend(ctx, dims)
  }, [voltageHistory])

  useEffect(() => {
    animRef.current = requestAnimationFrame(function animate() {
      draw()
      animRef.current = requestAnimationFrame(animate)
    })

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [draw])

  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current
      if (canvas) {
        const rect = canvas.getBoundingClientRect()
        setDimensions({ width: rect.width, height: rect.height })
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
    <div className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        className="w-full h-full rounded-xl"
        style={{ display: 'block' }}
      />
    </div>
  )
}
