import express, { type Request, type Response } from 'express'
import { getDb } from '../db.js'

const db = getDb()

const router = express.Router()

const ENERGY_BENCHMARKS = {
  theoreticalMinimum: 9500,
  worldClass: 12300,
  bestPractice: 12800,
  industryAverage: 13500,
  typicalHighConsumption: 14500,
} as const

const ANODE_AREA_M2 = 100
const CELL_VOLTAGE_CONSTANTS = {
  U_DECOMP: 1.18,
  U_ANODE: 0.35,
  U_CATHODE: 0.15,
  BASE_OHMIC_RESISTANCE: 1.2,
  REFERENCE_CURRENT_KA: 300,
  REFERENCE_POLE_DISTANCE: 5.0,
} as const

function calculateOhmicVoltage(currentKA: number, poleDistance: number): number {
  return (
    CELL_VOLTAGE_CONSTANTS.BASE_OHMIC_RESISTANCE *
    (currentKA / CELL_VOLTAGE_CONSTANTS.REFERENCE_CURRENT_KA) *
    (poleDistance / CELL_VOLTAGE_CONSTANTS.REFERENCE_POLE_DISTANCE)
  )
}

function calculateBubbleVoltage(currentKA: number, aluminaConc: number): number {
  return 0.1 + 0.05 * (1 - aluminaConc / 8) * Math.sqrt(currentKA / CELL_VOLTAGE_CONSTANTS.REFERENCE_CURRENT_KA)
}

function calculateCellVoltage(
  currentKA: number,
  aluminaConc: number,
  poleDistance: number
): number {
  return (
    CELL_VOLTAGE_CONSTANTS.U_DECOMP +
    CELL_VOLTAGE_CONSTANTS.U_ANODE +
    CELL_VOLTAGE_CONSTANTS.U_CATHODE +
    calculateBubbleVoltage(currentKA, aluminaConc) +
    calculateOhmicVoltage(currentKA, poleDistance)
  )
}

function calculateCurrentEfficiency(aluminaConc: number, currentKA: number, poleDistance: number): number {
  const poleFactor = 0.98 + 0.004 * (poleDistance - 5)
  return Math.max(
    0.7,
    (0.92 - 0.02 * Math.max(0, 4 - aluminaConc) - 0.001 * Math.max(0, currentKA - 400)) * poleFactor
  )
}

function calculateEnergyConsumption(cellVoltage: number, currentEfficiency: number): number {
  return (cellVoltage * 2980) / currentEfficiency
}

interface BenchmarkComparison {
  value: number
  delta: number
  deltaPercent: number
  category: string
}

function compareToBenchmark(currentValue: number, benchmark: number, benchmarkName: string): BenchmarkComparison {
  const delta = currentValue - benchmark
  const deltaPercent = (delta / benchmark) * 100
  let category = 'excellent'
  if (deltaPercent > 10) category = 'poor'
  else if (deltaPercent > 5) category = 'needs_improvement'
  else if (deltaPercent > 0) category = 'average'

  return {
    value: benchmark,
    delta: Number(delta.toFixed(0)),
    deltaPercent: Number(deltaPercent.toFixed(2)),
    category,
  }
}

router.post('/compare', (req: Request, res: Response) => {
  try {
    const { currentKA, aluminaConc, poleDistance } = req.body

    if (!currentKA || !aluminaConc || !poleDistance) {
      res.status(400).json({
        success: false,
        error: 'Missing required parameters: currentKA, aluminaConc, poleDistance',
      })
      return
    }

    const cellVoltage = calculateCellVoltage(currentKA, aluminaConc, poleDistance)
    const currentEfficiency = calculateCurrentEfficiency(aluminaConc, currentKA, poleDistance)
    const energyKWhPerTon = calculateEnergyConsumption(cellVoltage, currentEfficiency)

    const comparisons = {
      vsTheoreticalMinimum: compareToBenchmark(energyKWhPerTon, ENERGY_BENCHMARKS.theoreticalMinimum, '理论极限'),
      vsWorldClass: compareToBenchmark(energyKWhPerTon, ENERGY_BENCHMARKS.worldClass, '世界领先'),
      vsBestPractice: compareToBenchmark(energyKWhPerTon, ENERGY_BENCHMARKS.bestPractice, '行业最佳'),
      vsIndustryAverage: compareToBenchmark(energyKWhPerTon, ENERGY_BENCHMARKS.industryAverage, '行业平均'),
      vsTypicalHigh: compareToBenchmark(energyKWhPerTon, ENERGY_BENCHMARKS.typicalHighConsumption, '高能耗水平'),
    }

    const overallRating = (() => {
      if (energyKWhPerTon <= ENERGY_BENCHMARKS.worldClass) return 'excellent'
      if (energyKWhPerTon <= ENERGY_BENCHMARKS.bestPractice) return 'good'
      if (energyKWhPerTon <= ENERGY_BENCHMARKS.industryAverage) return 'average'
      return 'needs_improvement'
    })()

    const optimizationPotential = calculateOptimizationPotential(currentKA, aluminaConc, poleDistance, energyKWhPerTon)

    const costImpact = calculateCostImpact(energyKWhPerTon, ENERGY_BENCHMARKS.bestPractice)

    res.json({
      success: true,
      data: {
        current: {
          currentKA,
          aluminaConc: Number(aluminaConc.toFixed(1)),
          poleDistance: Number(poleDistance.toFixed(1)),
          cellVoltage: Number(cellVoltage.toFixed(3)),
          currentEfficiency: Number(currentEfficiency.toFixed(3)),
          energyKWhPerTon: Number(energyKWhPerTon.toFixed(0)),
        },
        benchmarks: ENERGY_BENCHMARKS,
        comparisons,
        overallRating,
        optimizationPotential,
        costImpact,
        ratingDescription: getRatingDescription(overallRating),
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to compare with benchmarks',
    })
  }
})

router.get('/levels', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      levels: [
        { key: 'theoreticalMinimum', name: '理论极限', value: 9500, color: '#10b981', description: '物理化学理论最低能耗' },
        { key: 'worldClass', name: '世界领先', value: 12300, color: '#059669', description: '全球Top 5%铝厂水平' },
        { key: 'bestPractice', name: '行业最佳', value: 12800, color: '#0891b2', description: '行业标杆企业水平' },
        { key: 'industryAverage', name: '行业平均', value: 13500, color: '#f59e0b', description: '全球平均水平' },
        { key: 'typicalHighConsumption', name: '高能耗', value: 14500, color: '#ef4444', description: '需要重点改进' },
      ],
      voltageBreakdown: [
        { key: 'decomposition', name: '分解电压', value: 1.18, percent: 39 },
        { key: 'anodeOvervoltage', name: '阳极过电压', value: 0.35, percent: 12 },
        { key: 'cathodeOvervoltage', name: '阴极过电压', value: 0.15, percent: 5 },
        { key: 'bubbleEffect', name: '气泡效应', value: 0.12, percent: 4 },
        { key: 'ohmicDrop', name: '欧姆压降', value: 1.2, percent: 40 },
      ],
    },
  })
})

router.get('/history-compare', (req: Request, res: Response) => {
  try {
    const limit = Number(req.query.limit) || 30

    const snapshots = db
      .prepare(
        'SELECT id, currentKA, aluminaConc, poleDistance, cellVoltage, energyKWhPerTon, currentEfficiency, temperature, createdAt FROM snapshots ORDER BY createdAt DESC LIMIT ?'
      )
      .all(limit) as any[]

    if (snapshots.length === 0) {
      res.json({
        success: true,
        data: {
          snapshots: [],
          trend: {
            energyTrend: 'stable',
            energyChange: 0,
            efficiencyTrend: 'stable',
            efficiencyChange: 0,
          },
        },
      })
      return
    }

    const sorted = snapshots.reverse()
    const first = sorted[0]
    const last = sorted[sorted.length - 1]

    const energyChange = last.energyKWhPerTon - first.energyKWhPerTon
    const efficiencyChange = (last.currentEfficiency - first.currentEfficiency) * 100

    const trend = {
      energyTrend: energyChange < -100 ? 'improving' : energyChange > 100 ? 'worsening' : 'stable',
      energyChange: Number(energyChange.toFixed(0)),
      efficiencyTrend: efficiencyChange > 0.5 ? 'improving' : efficiencyChange < -0.5 ? 'worsening' : 'stable',
      efficiencyChange: Number(efficiencyChange.toFixed(2)),
    }

    const enriched = sorted.map((s) => {
      const vsBestPractice = s.energyKWhPerTon - ENERGY_BENCHMARKS.bestPractice
      return {
        ...s,
        vsBestPractice: Number(vsBestPractice.toFixed(0)),
        vsBestPracticePercent: Number(((vsBestPractice / ENERGY_BENCHMARKS.bestPractice) * 100).toFixed(2)),
      }
    })

    res.json({
      success: true,
      data: {
        snapshots: enriched,
        trend,
        bestPractice: ENERGY_BENCHMARKS.bestPractice,
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get history comparison',
    })
  }
})

function calculateOptimizationPotential(
  currentKA: number,
  aluminaConc: number,
  poleDistance: number,
  currentEnergy: number
) {
  const optimizations = []

  if (poleDistance > 5.0) {
    const targetPoleDistance = 4.8
    const targetVoltage = calculateCellVoltage(currentKA, aluminaConc, targetPoleDistance)
    const targetEfficiency = calculateCurrentEfficiency(aluminaConc, currentKA, targetPoleDistance)
    const targetEnergy = calculateEnergyConsumption(targetVoltage, targetEfficiency)
    const savings = currentEnergy - targetEnergy

    if (savings > 0) {
      optimizations.push({
        measure: '降低极距',
        description: `极距从${poleDistance.toFixed(1)}cm降至4.8cm`,
        estimatedSavings: Number(savings.toFixed(0)),
        difficulty: 'medium',
        paybackMonths: 3,
      })
    }
  }

  if (currentKA > 380) {
    const targetCurrent = 350
    const targetVoltage = calculateCellVoltage(targetCurrent, aluminaConc, poleDistance)
    const targetEfficiency = calculateCurrentEfficiency(aluminaConc, targetCurrent, poleDistance)
    const targetEnergy = calculateEnergyConsumption(targetVoltage, targetEfficiency)
    const savings = currentEnergy - targetEnergy

    if (savings > 0) {
      optimizations.push({
        measure: '优化电流强度',
        description: `电流从${currentKA}kA降至350kA`,
        estimatedSavings: Number(savings.toFixed(0)),
        difficulty: 'high',
        paybackMonths: 6,
      })
    }
  }

  if (aluminaConc < 3.5) {
    const targetConc = 4.0
    const targetVoltage = calculateCellVoltage(currentKA, targetConc, poleDistance)
    const targetEfficiency = calculateCurrentEfficiency(targetConc, currentKA, poleDistance)
    const targetEnergy = calculateEnergyConsumption(targetVoltage, targetEfficiency)
    const savings = currentEnergy - targetEnergy

    if (savings > 0) {
      optimizations.push({
        measure: '稳定氧化铝浓度',
        description: `浓度从${aluminaConc.toFixed(1)}%提升至4.0%`,
        estimatedSavings: Number(savings.toFixed(0)),
        difficulty: 'low',
        paybackMonths: 1,
      })
    }
  }

  const totalSavings = optimizations.reduce((sum, o) => sum + o.estimatedSavings, 0)

  return {
    measures: optimizations,
    totalEstimatedSavings: Number(totalSavings.toFixed(0)),
    bestCaseEnergy: Number((currentEnergy - totalSavings).toFixed(0)),
  }
}

function calculateCostImpact(currentEnergy: number, bestPractice: number) {
  const electricityPrice = 0.55
  const annualProduction = 300000

  const energyDiff = currentEnergy - bestPractice
  const annualCostDelta = (energyDiff / 1000) * electricityPrice * annualProduction
  const monthlyCostDelta = annualCostDelta / 12

  return {
    electricityPrice,
    annualProduction,
    annualCostImpact: Number(annualCostDelta.toFixed(0)),
    monthlyCostImpact: Number(monthlyCostDelta.toFixed(0)),
    currency: 'CNY',
  }
}

function getRatingDescription(rating: string): string {
  switch (rating) {
    case 'excellent':
      return '能耗水平处于世界领先行列，继续保持并探索进一步优化空间'
    case 'good':
      return '能耗水平优于行业平均，可通过精细化管理向世界领先迈进'
    case 'average':
      return '能耗水平处于行业平均，建议实施优化措施提升竞争力'
    case 'needs_improvement':
      return '能耗偏高，建议立即实施节能改造项目'
    default:
      return ''
  }
}

export default router
