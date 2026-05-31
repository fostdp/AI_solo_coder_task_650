import express, { type Request, type Response } from 'express'
import { getDb } from '../db.js'

const db = getDb()

const router = express.Router()

const ANODE_AREA_M2 = 100
const CELL_VOLTAGE_CONSTANTS = {
  U_DECOMP: 1.18,
  U_ANODE: 0.35,
  U_CATHODE: 0.15,
  BASE_OHMIC_RESISTANCE: 1.2,
  REFERENCE_CURRENT_KA: 300,
  REFERENCE_POLE_DISTANCE: 5.0,
  AE_TRIGGER_CONC: 2.0,
  AE_MAINTAIN_CONC: 2.5,
  CRITICAL_DENSITY_BASE: 0.7,
  CRITICAL_DENSITY_SLOPE: 0.15,
} as const

function calculateCurrentDensity(currentKA: number): number {
  return (currentKA * 1000) / (ANODE_AREA_M2 * 10000)
}

function calculateCriticalDensity(aluminaConc: number): number {
  return CELL_VOLTAGE_CONSTANTS.CRITICAL_DENSITY_BASE + CELL_VOLTAGE_CONSTANTS.CRITICAL_DENSITY_SLOPE * aluminaConc
}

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
): { total: number; components: Record<string, number> } {
  const components: Record<string, number> = {
    uDecomp: CELL_VOLTAGE_CONSTANTS.U_DECOMP,
    uAnode: CELL_VOLTAGE_CONSTANTS.U_ANODE,
    uCathode: CELL_VOLTAGE_CONSTANTS.U_CATHODE,
    uBubble: calculateBubbleVoltage(currentKA, aluminaConc),
    uOhmic: calculateOhmicVoltage(currentKA, poleDistance),
  }
  const total = Object.values(components).reduce((sum, v) => sum + v, 0)
  return { total, components }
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

router.post('/predict', (req: Request, res: Response) => {
  try {
    const { currentKA, aluminaConc, poleDistance, horizonMinutes = 30 } = req.body

    if (!currentKA || !aluminaConc || !poleDistance) {
      res.status(400).json({
        success: false,
        error: 'Missing required parameters: currentKA, aluminaConc, poleDistance',
      })
      return
    }

    const currentDensity = calculateCurrentDensity(currentKA)
    const criticalDensity = calculateCriticalDensity(aluminaConc)
    const voltage = calculateCellVoltage(currentKA, aluminaConc, poleDistance)
    const currentEfficiency = calculateCurrentEfficiency(aluminaConc, currentKA, poleDistance)
    const energyKWhPerTon = calculateEnergyConsumption(voltage.total, currentEfficiency)

    const aeRiskLevel = (() => {
      if (aluminaConc < 1.5 && currentDensity > criticalDensity) return 'critical'
      if (aluminaConc < 2.0 && currentDensity > criticalDensity * 0.9) return 'high'
      if (aluminaConc < 2.5 && currentDensity > criticalDensity * 0.8) return 'medium'
      return 'low'
    })()

    const predictions = []
    const steps = Math.min(horizonMinutes, 60)
    for (let i = 0; i < steps; i++) {
      const projectedConc = Math.max(0.5, aluminaConc - i * 0.02)
      const projectedDensity = calculateCriticalDensity(projectedConc)
      const projectedVoltage = calculateCellVoltage(currentKA, projectedConc, poleDistance)
      const projectedEfficiency = calculateCurrentEfficiency(projectedConc, currentKA, poleDistance)
      const projectedEnergy = calculateEnergyConsumption(projectedVoltage.total, projectedEfficiency)

      predictions.push({
        minute: i + 1,
        projectedAluminaConc: Number(projectedConc.toFixed(2)),
        projectedCellVoltage: Number(projectedVoltage.total.toFixed(3)),
        projectedCurrentEfficiency: Number(projectedEfficiency.toFixed(3)),
        projectedEnergyKWhPerTon: Number(projectedEnergy.toFixed(0)),
        aeRisk: projectedConc < 2.0 && currentDensity > projectedDensity ? 'warning' : 'normal',
      })
    }

    const warningCount = predictions.filter((p) => p.aeRisk === 'warning').length

    res.json({
      success: true,
      data: {
        currentState: {
          currentDensity: Number(currentDensity.toFixed(3)),
          criticalDensity: Number(criticalDensity.toFixed(3)),
          cellVoltage: Number(voltage.total.toFixed(3)),
          voltageComponents: voltage.components,
          currentEfficiency: Number(currentEfficiency.toFixed(3)),
          energyKWhPerTon: Number(energyKWhPerTon.toFixed(0)),
        },
        aeRisk: {
          level: aeRiskLevel,
          currentDensityRatio: Number((currentDensity / criticalDensity).toFixed(3)),
          estimatedMinutesToEffect: aeRiskLevel === 'low' ? null : Math.max(0, Math.floor((aluminaConc - 2.0) / 0.02)),
          warningsInHorizon: warningCount,
        },
        predictions,
        recommendations: generateRecommendations(aeRiskLevel, aluminaConc, currentKA, poleDistance, currentEfficiency),
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to generate prediction',
    })
  }
})

router.post('/batch-analyze', (req: Request, res: Response) => {
  try {
    const { paramSets } = req.body

    if (!Array.isArray(paramSets)) {
      res.status(400).json({
        success: false,
        error: 'paramSets must be an array',
      })
      return
    }

    const results = paramSets.map((params: any, index: number) => {
      const { currentKA, aluminaConc, poleDistance } = params
      const currentDensity = calculateCurrentDensity(currentKA)
      const criticalDensity = calculateCriticalDensity(aluminaConc)
      const voltage = calculateCellVoltage(currentKA, aluminaConc, poleDistance)
      const currentEfficiency = calculateCurrentEfficiency(aluminaConc, currentKA, poleDistance)
      const energyKWhPerTon = calculateEnergyConsumption(voltage.total, currentEfficiency)
      const willTriggerAE = aluminaConc < 2.0 && currentDensity > criticalDensity

      return {
        index,
        params,
        currentDensity: Number(currentDensity.toFixed(3)),
        criticalDensity: Number(criticalDensity.toFixed(3)),
        cellVoltage: Number(voltage.total.toFixed(3)),
        currentEfficiency: Number(currentEfficiency.toFixed(3)),
        energyKWhPerTon: Number(energyKWhPerTon.toFixed(0)),
        willTriggerAE,
      }
    })

    const optimalIndex = results.reduce((bestIdx, curr, idx, arr) => {
      const best = arr[bestIdx]
      return curr.energyKWhPerTon < best.energyKWhPerTon && !curr.willTriggerAE ? idx : bestIdx
    }, 0)

    res.json({
      success: true,
      data: {
        results,
        optimalConfig: results[optimalIndex],
        totalAnalyzed: results.length,
        aeRiskCount: results.filter((r) => r.willTriggerAE).length,
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to batch analyze',
    })
  }
})

function generateRecommendations(
  riskLevel: string,
  aluminaConc: number,
  currentKA: number,
  poleDistance: number,
  currentEfficiency: number
): string[] {
  const recommendations: string[] = []

  if (riskLevel === 'critical') {
    recommendations.push('🚨 紧急：立即添加氧化铝，防止阳极效应发生！')
    recommendations.push('建议：临时降低电流以降低电流密度')
  } else if (riskLevel === 'high') {
    recommendations.push('⚠️ 高风险：请在15分钟内补充氧化铝')
    recommendations.push('建议：监控电流密度变化趋势')
  } else if (riskLevel === 'medium') {
    recommendations.push('⚡ 中风险：准备氧化铝加料程序')
  }

  if (poleDistance > 5.5) {
    recommendations.push(`💡 极距优化：当前${poleDistance.toFixed(1)}cm，建议降至4.5-5.0cm可降低能耗约${((poleDistance - 5) * 6).toFixed(0)}%`)
  }

  if (currentKA > 420) {
    recommendations.push(`💡 电流优化：当前${currentKA}kA偏高，如产品质量允许，可降至380-400kA运行`)
  }

  if (currentEfficiency < 0.88) {
    recommendations.push(`💡 效率优化：电流效率${(currentEfficiency * 100).toFixed(1)}%偏低，检查槽温和电解质成分`)
  }

  if (aluminaConc > 5) {
    recommendations.push(`💡 浓度优化：氧化铝${aluminaConc.toFixed(1)}%偏高，注意沉淀风险`)
  }

  if (recommendations.length === 0) {
    recommendations.push('✅ 当前工艺参数状态良好，继续保持！')
  }

  return recommendations
}

export default router
