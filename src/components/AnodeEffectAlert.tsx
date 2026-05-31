import { useState, useEffect, useCallback } from 'react'
import { AlertTriangle, Zap, TrendingUp, TrendingDown, Clock, ChevronRight, RefreshCw } from 'lucide-react'
import { useSimulationStore } from '@/hooks/useSimulationStore'

interface AlertPrediction {
  level: 'low' | 'medium' | 'high' | 'critical'
  currentDensityRatio: number
  estimatedMinutesToEffect: number | null
  warningsInHorizon: number
  recommendations: string[]
}

interface PredictionPoint {
  minute: number
  projectedAluminaConc: number
  projectedCellVoltage: number
  projectedCurrentEfficiency: number
  projectedEnergyKWhPerTon: number
  aeRisk: 'warning' | 'normal'
}

const RISK_COLORS = {
  low: { bg: 'bg-emerald-950/30', border: 'border-emerald-500/40', text: 'text-emerald-400', label: '低风险' },
  medium: { bg: 'bg-yellow-950/30', border: 'border-yellow-500/40', text: 'text-yellow-400', label: '中风险' },
  high: { bg: 'bg-orange-950/30', border: 'border-orange-500/40', text: 'text-orange-400', label: '高风险' },
  critical: { bg: 'bg-red-950/30', border: 'border-red-500/40', text: 'text-red-400', label: '临界' },
}

export default function AnodeEffectAlert() {
  const currentKA = useSimulationStore((s) => s.currentKA)
  const aluminaConc = useSimulationStore((s) => s.aluminaConc)
  const poleDistance = useSimulationStore((s) => s.poleDistance)
  const isAnodeEffect = useSimulationStore((s) => s.isAnodeEffect)
  const isRunning = useSimulationStore((s) => s.isRunning)

  const [prediction, setPrediction] = useState<AlertPrediction | null>(null)
  const [predictions, setPredictions] = useState<PredictionPoint[]>([])
  const [loading, setLoading] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  const fetchPrediction = useCallback(async () => {
    if (!isRunning) return

    setLoading(true)
    try {
      const res = await fetch('/api/alerts/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentKA,
          aluminaConc,
          poleDistance,
          horizonMinutes: 30,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setPrediction(data.data.aeRisk)
          setPredictions(data.data.predictions)
          setLastUpdate(new Date())
        }
      }
    } catch {
      // Silent fail
    }
    setLoading(false)
  }, [currentKA, aluminaConc, poleDistance, isRunning])

  useEffect(() => {
    fetchPrediction()
    const interval = setInterval(fetchPrediction, 5000)
    return () => clearInterval(interval)
  }, [fetchPrediction])

  if (isAnodeEffect) {
    return (
      <div className="rounded-xl border border-red-500/50 bg-red-950/40 p-4 animate-pulse">
        <div className="flex items-center gap-2 mb-2">
          <Zap className="text-red-400" size={18} />
          <span className="text-red-400 font-bold font-oxanium text-sm">⚡ 阳极效应进行中</span>
        </div>
        <p className="text-red-300/70 text-xs">
          槽电压急剧升高，能量损耗大幅增加。请立即提高氧化铝浓度至 3% 以上。
        </p>
      </div>
    )
  }

  const riskStyle = prediction ? RISK_COLORS[prediction.level] : RISK_COLORS.low

  return (
    <div className={`rounded-xl border ${riskStyle.border} ${riskStyle.bg} p-4`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className={riskStyle.text} size={16} />
          <span className="text-xs text-gray-400 uppercase tracking-wider font-oxanium">
            效应预警
          </span>
        </div>
        <div className="flex items-center gap-2">
          {loading && <RefreshCw className="w-3 h-3 text-gray-500 animate-spin" />}
          <span className={`text-xs font-bold font-oxanium ${riskStyle.text}`}>
            {prediction?.level.toUpperCase() || 'LOW'}
          </span>
        </div>
      </div>

      {prediction && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div className="bg-black/20 rounded-lg p-2">
              <span className="text-gray-500 block">电流密度比</span>
              <span className={`font-bold font-oxanium ${prediction.currentDensityRatio > 1 ? 'text-orange-400' : 'text-gray-300'}`}>
                {prediction.currentDensityRatio.toFixed(2)}x
              </span>
            </div>
            <div className="bg-black/20 rounded-lg p-2">
              <span className="text-gray-500 block">预计效应时间</span>
              <span className="font-bold font-oxanium text-yellow-400">
                {prediction.estimatedMinutesToEffect !== null
                  ? `${prediction.estimatedMinutesToEffect}分钟`
                  : '--'}
              </span>
            </div>
          </div>

          {predictions.length > 0 && (
            <div className="bg-black/20 rounded-lg p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-gray-500">30分钟趋势预测</span>
                <span className="text-[9px] text-gray-600">
                  预警点: {prediction.warningsInHorizon}/{predictions.length}
                </span>
              </div>
              <div className="flex items-end gap-0.5 h-10">
                {predictions.filter((_, i) => i % 3 === 0).map((p) => (
                  <div
                    key={p.minute}
                    className={`flex-1 rounded-t ${
                      p.aeRisk === 'warning'
                        ? 'bg-orange-500/60'
                        : p.projectedAluminaConc < 2.5
                        ? 'bg-yellow-500/40'
                        : 'bg-emerald-500/40'
                    }`}
                    style={{ height: `${Math.min(100, (p.projectedCellVoltage / 6) * 100)}%` }}
                    title={`${p.minute}分钟: ${p.projectedAluminaConc.toFixed(1)}%, ${p.projectedCellVoltage.toFixed(2)}V`}
                  />
                ))}
              </div>
            </div>
          )}

          {prediction.recommendations.length > 0 && prediction.level !== 'low' && (
            <div className="space-y-1">
              {prediction.recommendations.slice(0, 2).map((rec, i) => (
                <div key={i} className="flex items-start gap-1.5 text-[10px] text-gray-400">
                  <ChevronRight size={10} className="mt-0.5 flex-shrink-0" />
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          )}

          {lastUpdate && (
            <div className="flex items-center gap-1 text-[9px] text-gray-600">
              <Clock size={9} />
              <span>更新于 {lastUpdate.toLocaleTimeString('zh-CN')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
