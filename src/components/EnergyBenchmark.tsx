import { useState, useEffect, useCallback } from 'react'
import { TrendingUp, TrendingDown, Minus, Target, Zap, DollarSign, Lightbulb, RefreshCw } from 'lucide-react'
import { useSimulationStore } from '@/hooks/useSimulationStore'

interface BenchmarkData {
  current: {
    currentKA: number
    aluminaConc: number
    poleDistance: number
    cellVoltage: number
    currentEfficiency: number
    energyKWhPerTon: number
  }
  benchmarks: {
    theoreticalMinimum: number
    worldClass: number
    bestPractice: number
    industryAverage: number
    typicalHighConsumption: number
  }
  comparisons: {
    vsTheoreticalMinimum: { value: number; delta: number; deltaPercent: number; category: string }
    vsWorldClass: { value: number; delta: number; deltaPercent: number; category: string }
    vsBestPractice: { value: number; delta: number; deltaPercent: number; category: string }
    vsIndustryAverage: { value: number; delta: number; deltaPercent: number; category: string }
    vsTypicalHigh: { value: number; delta: number; deltaPercent: number; category: string }
  }
  overallRating: 'excellent' | 'good' | 'average' | 'needs_improvement'
  optimizationPotential: {
    measures: {
      measure: string
      description: string
      estimatedSavings: number
      difficulty: string
      paybackMonths: number
    }[]
    totalEstimatedSavings: number
    bestCaseEnergy: number
  }
  costImpact: {
    electricityPrice: number
    annualProduction: number
    annualCostImpact: number
    monthlyCostImpact: number
    currency: string
  }
  ratingDescription: string
}

const RATING_COLORS = {
  excellent: { bg: 'bg-emerald-500', text: 'text-emerald-400', label: '优秀' },
  good: { bg: 'bg-blue-500', text: 'text-blue-400', label: '良好' },
  average: { bg: 'bg-yellow-500', text: 'text-yellow-400', label: '一般' },
  needs_improvement: { bg: 'bg-red-500', text: 'text-red-400', label: '需改进' },
}

const DIFFICULTY_COLORS = {
  low: 'bg-emerald-500/20 text-emerald-400',
  medium: 'bg-yellow-500/20 text-yellow-400',
  high: 'bg-red-500/20 text-red-400',
}

export default function EnergyBenchmark() {
  const currentKA = useSimulationStore((s) => s.currentKA)
  const aluminaConc = useSimulationStore((s) => s.aluminaConc)
  const poleDistance = useSimulationStore((s) => s.poleDistance)
  const isRunning = useSimulationStore((s) => s.isRunning)

  const [benchmark, setBenchmark] = useState<BenchmarkData | null>(null)
  const [loading, setLoading] = useState(false)

  const fetchBenchmark = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/benchmark/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentKA,
          aluminaConc,
          poleDistance,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setBenchmark(data.data)
        }
      }
    } catch {
      // Silent fail
    }
    setLoading(false)
  }, [currentKA, aluminaConc, poleDistance])

  useEffect(() => {
    fetchBenchmark()
  }, [fetchBenchmark])

  const ratingStyle = benchmark ? RATING_COLORS[benchmark.overallRating] : RATING_COLORS.average

  const getDeltaIcon = (delta: number) => {
    if (delta > 50) return <TrendingUp size={12} className="text-red-400" />
    if (delta < -50) return <TrendingDown size={12} className="text-emerald-400" />
    return <Minus size={12} className="text-gray-500" />
  }

  const getDeltaColor = (delta: number) => {
    if (delta > 100) return 'text-red-400'
    if (delta > 0) return 'text-orange-400'
    if (delta < -100) return 'text-emerald-400'
    return 'text-gray-400'
  }

  return (
    <div className="rounded-xl border border-gray-700/50 bg-gray-800/40 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Target size={16} className="text-cyan-400" />
          <span className="text-xs text-gray-400 uppercase tracking-wider font-oxanium">
            能耗基准对比
          </span>
        </div>
        <button
          onClick={fetchBenchmark}
          disabled={loading}
          className="p-1 rounded hover:bg-gray-700/50 transition-colors"
        >
          <RefreshCw size={12} className={`text-gray-400 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {benchmark ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] text-gray-500 block">综合评级</span>
              <div className="flex items-center gap-2 mt-0.5">
                <div className={`w-2 h-2 rounded-full ${ratingStyle.bg}`} />
                <span className={`font-bold font-oxanium ${ratingStyle.text}`}>
                  {ratingStyle.label}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-gray-500 block">当前能耗</span>
              <span className="text-xl font-bold font-oxanium text-cyan-300">
                {benchmark.current.energyKWhPerTon.toFixed(0)}
              </span>
              <span className="text-[10px] text-gray-500 ml-1">kWh/t-Al</span>
            </div>
          </div>

          <div className="space-y-1.5">
            {[
              { key: 'vsBestPractice', label: '行业最佳', target: 12800 },
              { key: 'vsIndustryAverage', label: '行业平均', target: 13500 },
            ].map(({ key, label, target }) => {
              const comp = benchmark.comparisons[key as keyof typeof benchmark.comparisons]
              const progress = Math.min(100, Math.max(0, ((target - benchmark.current.energyKWhPerTon) / (target - 9500)) * 100 + 50))
              return (
                <div key={key} className="bg-black/20 rounded-lg p-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-gray-500">{label}</span>
                    <div className="flex items-center gap-1">
                      {getDeltaIcon(comp.delta)}
                      <span className={`text-[10px] font-oxanium ${getDeltaColor(comp.delta)}`}>
                        {comp.delta >= 0 ? '+' : ''}{comp.delta.toFixed(0)} kWh
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        comp.delta <= 0 ? 'bg-emerald-500' : comp.delta <= 500 ? 'bg-yellow-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.max(5, progress)}%` }}
                    />
                  </div>
                  <div className="flex justify-between mt-0.5">
                    <span className="text-[9px] text-gray-600">理论 9500</span>
                    <span className="text-[9px] text-gray-500 font-oxanium">{target}</span>
                  </div>
                </div>
              )
            })}
          </div>

          {benchmark.optimizationPotential.measures.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Lightbulb size={12} className="text-yellow-400" />
                <span className="text-[10px] text-gray-500">优化潜力</span>
              </div>
              <div className="space-y-1.5">
                {benchmark.optimizationPotential.measures.slice(0, 2).map((measure, i) => (
                  <div key={i} className="bg-black/20 rounded-lg p-2">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-[11px] text-gray-300 font-medium">{measure.measure}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded ${DIFFICULTY_COLORS[measure.difficulty as keyof typeof DIFFICULTY_COLORS]}`}>
                        {measure.difficulty === 'low' ? '易' : measure.difficulty === 'medium' ? '中' : '难'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] text-gray-500">{measure.description}</span>
                      <span className="text-[10px] text-emerald-400 font-oxanium">
                        -{measure.estimatedSavings} kWh
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 p-2 bg-emerald-950/30 rounded-lg border border-emerald-500/20">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-emerald-400/70">预计总节能空间</span>
                  <span className="text-sm font-bold text-emerald-400 font-oxanium">
                    -{benchmark.optimizationPotential.totalEstimatedSavings} kWh/t-Al
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 p-2 bg-orange-950/20 rounded-lg border border-orange-500/20">
            <DollarSign size={14} className="text-orange-400" />
            <div className="flex-1">
              <div className="text-[10px] text-orange-400/70">成本影响 (vs 行业最佳)</div>
              <div className="text-[11px] text-orange-300 font-oxanium">
                ¥ {Math.abs(benchmark.costImpact.annualCostImpact).toLocaleString()} / 年
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center py-8">
          <RefreshCw size={20} className="text-gray-600 animate-spin" />
        </div>
      )}
    </div>
  )
}
