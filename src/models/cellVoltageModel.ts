export const ANODE_AREA_M2 = 100

export const CELL_VOLTAGE_CONSTANTS = {
  U_DECOMP: 1.18,
  U_ANODE: 0.35,
  U_CATHODE: 0.15,
  BASE_OHMIC_RESISTANCE: 1.2,
  REFERENCE_CURRENT_KA: 300,
  REFERENCE_POLE_DISTANCE: 5.0,
  AE_TRIGGER_CONC: 2.0,
  AE_MAINTAIN_CONC: 2.5,
  AE_BASE_VOLTAGE: 10,
  AE_VOLTAGE_SLOPE: 20,
  CRITICAL_DENSITY_BASE: 0.7,
  CRITICAL_DENSITY_SLOPE: 0.15,
} as const

export interface VoltageComponents {
  uDecomp: number
  uAnode: number
  uCathode: number
  uBubble: number
  uOhmic: number
  uAnodeEffect: number
  noise: number
  total: number
}

export interface ProcessParams {
  currentKA: number
  aluminaConc: number
  poleDistance: number
}

export interface CellVoltageResult {
  components: VoltageComponents
  isAnodeEffect: boolean
  currentDensity: number
  criticalDensity: number
}

export interface AeFrequencyResult {
  frequency: number
  currentDensity: number
  densityFactor: number
  concentrationFactor: number
}

export interface CellModelSnapshot {
  params: ProcessParams
  voltage: CellVoltageResult
  currentEfficiency: number
  temperature: number
  aeFrequency: AeFrequencyResult
  aeEventCount: number
  timestamp: number
}

export function calculateCurrentDensity(currentKA: number): number {
  return (currentKA * 1000) / (ANODE_AREA_M2 * 10000)
}

export function calculateCriticalDensity(aluminaConc: number): number {
  return (
    CELL_VOLTAGE_CONSTANTS.CRITICAL_DENSITY_BASE +
    CELL_VOLTAGE_CONSTANTS.CRITICAL_DENSITY_SLOPE * aluminaConc
  )
}

export function checkAnodeEffectState(
  params: ProcessParams,
  prevIsAnodeEffect: boolean
): { isAnodeEffect: boolean; currentDensity: number; criticalDensity: number } {
  const currentDensity = calculateCurrentDensity(params.currentKA)
  const criticalDensity = calculateCriticalDensity(params.aluminaConc)

  const shouldTriggerAE =
    params.aluminaConc < CELL_VOLTAGE_CONSTANTS.AE_TRIGGER_CONC &&
    currentDensity > criticalDensity

  const shouldMaintainAE =
    prevIsAnodeEffect &&
    params.aluminaConc < CELL_VOLTAGE_CONSTANTS.AE_MAINTAIN_CONC &&
    currentDensity > criticalDensity * 0.8

  return {
    isAnodeEffect: shouldTriggerAE || shouldMaintainAE,
    currentDensity,
    criticalDensity,
  }
}

export function calculateBubbleVoltage(params: ProcessParams): number {
  const { currentKA, aluminaConc } = params
  const { REFERENCE_CURRENT_KA } = CELL_VOLTAGE_CONSTANTS
  return 0.1 + 0.05 * (1 - aluminaConc / 8) * Math.sqrt(currentKA / REFERENCE_CURRENT_KA)
}

export function calculateOhmicVoltage(params: ProcessParams): number {
  const { currentKA, poleDistance } = params
  const { BASE_OHMIC_RESISTANCE, REFERENCE_CURRENT_KA, REFERENCE_POLE_DISTANCE } =
    CELL_VOLTAGE_CONSTANTS
  return (
    BASE_OHMIC_RESISTANCE *
    (currentKA / REFERENCE_CURRENT_KA) *
    (poleDistance / REFERENCE_POLE_DISTANCE)
  )
}

export function calculateAnodeEffectVoltage(
  aluminaConc: number,
  isAnodeEffect: boolean
): number {
  if (!isAnodeEffect) return 0
  const { AE_BASE_VOLTAGE, AE_VOLTAGE_SLOPE, AE_TRIGGER_CONC } = CELL_VOLTAGE_CONSTANTS
  return AE_BASE_VOLTAGE + AE_VOLTAGE_SLOPE * Math.max(0, AE_TRIGGER_CONC - aluminaConc)
}

export function calculateCellVoltage(
  params: ProcessParams,
  prevIsAnodeEffect: boolean
): CellVoltageResult {
  const { U_DECOMP, U_ANODE, U_CATHODE } = CELL_VOLTAGE_CONSTANTS

  const aeState = checkAnodeEffectState(params, prevIsAnodeEffect)

  const uBubble = calculateBubbleVoltage(params)
  const uOhmic = calculateOhmicVoltage(params)
  const uAnodeEffect = calculateAnodeEffectVoltage(params.aluminaConc, aeState.isAnodeEffect)

  const noise = (Math.random() - 0.5) * 0.08

  const total =
    U_DECOMP + U_ANODE + U_CATHODE + uBubble + uOhmic + uAnodeEffect + noise

  return {
    components: {
      uDecomp: U_DECOMP,
      uAnode: U_ANODE,
      uCathode: U_CATHODE,
      uBubble,
      uOhmic,
      uAnodeEffect,
      noise,
      total,
    },
    isAnodeEffect: aeState.isAnodeEffect,
    currentDensity: aeState.currentDensity,
    criticalDensity: aeState.criticalDensity,
  }
}

export function calculateAeFrequency(params: ProcessParams): AeFrequencyResult {
  const currentDensity = calculateCurrentDensity(params.currentKA)
  const densityFactor = Math.max(0, (currentDensity - 0.5) * 2)
  const concentrationFactor = 3.5 - 1.2 * params.aluminaConc
  const frequency = Math.max(0, concentrationFactor * densityFactor)

  return {
    frequency,
    currentDensity,
    densityFactor,
    concentrationFactor,
  }
}

export function calculateCurrentEfficiency(params: ProcessParams): number {
  const { aluminaConc, currentKA, poleDistance } = params
  const poleFactor = 0.98 + 0.004 * (poleDistance - 5)
  return Math.max(
    0.7,
    (0.92 - 0.02 * Math.max(0, 4 - aluminaConc) - 0.001 * Math.max(0, currentKA - 400)) *
      poleFactor
  )
}

export function calculateTemperature(
  params: ProcessParams,
  isAnodeEffect: boolean
): number {
  const { currentKA, aluminaConc, poleDistance } = params
  let temp = 960 + (currentKA - 300) * 0.15 + (poleDistance - 5) * 3
  if (isAnodeEffect) {
    temp += 15 + (CELL_VOLTAGE_CONSTANTS.AE_TRIGGER_CONC - aluminaConc) * 10
  }
  return temp + (Math.random() - 0.5) * 2
}

export function calculateEnergyConsumption(
  cellVoltage: number,
  currentEfficiency: number
): number {
  return (cellVoltage * 2980) / currentEfficiency
}

export class CellVoltageModel {
  private aeEventCount: number = 0
  private lastSnapshot: CellModelSnapshot | null = null

  reset(): void {
    this.aeEventCount = 0
    this.lastSnapshot = null
  }

  step(params: ProcessParams, prevIsAnodeEffect: boolean, dt: number = 1): {
    voltageResult: CellVoltageResult
    aeFrequencyResult: AeFrequencyResult
    currentEfficiency: number
    temperature: number
    energyKWhPerTon: number
    aeEventCount: number
  } {
    const voltageResult = calculateCellVoltage(params, prevIsAnodeEffect)
    const aeFrequencyResult = calculateAeFrequency(params)
    const currentEfficiency = calculateCurrentEfficiency(params)
    const temperature = calculateTemperature(params, voltageResult.isAnodeEffect)
    const energyKWhPerTon = calculateEnergyConsumption(
      voltageResult.components.total,
      currentEfficiency
    )

    if (!prevIsAnodeEffect && voltageResult.isAnodeEffect) {
      this.aeEventCount++
    }

    this.lastSnapshot = {
      params,
      voltage: voltageResult,
      currentEfficiency,
      temperature,
      aeFrequency: aeFrequencyResult,
      aeEventCount: this.aeEventCount,
      timestamp: Date.now(),
    }

    return {
      voltageResult,
      aeFrequencyResult,
      currentEfficiency,
      temperature,
      energyKWhPerTon,
      aeEventCount: this.aeEventCount,
    }
  }

  getAeEventCount(): number {
    return this.aeEventCount
  }

  getLastSnapshot(): CellModelSnapshot | null {
    return this.lastSnapshot
  }

  getVoltageBreakdown(params: ProcessParams, isAnodeEffect: boolean): {
    name: string
    value: number
    percentage: number
    description: string
  }[] {
    const voltageResult = calculateCellVoltage(params, isAnodeEffect)
    const { components } = voltageResult
    const total = components.total

    return [
      {
        name: '分解电压',
        value: components.uDecomp,
        percentage: (components.uDecomp / total) * 100,
        description: 'Al₂O₃ → 2Al + 3/2O₂ 电化学反应所需理论电压',
      },
      {
        name: '阳极过电压',
        value: components.uAnode,
        percentage: (components.uAnode / total) * 100,
        description: '碳阳极表面 CO₂ 析出的活化过电位',
      },
      {
        name: '阴极过电压',
        value: components.uCathode,
        percentage: (components.uCathode / total) * 100,
        description: '液态铝阴极的浓差过电位',
      },
      {
        name: '气泡层压降',
        value: components.uBubble,
        percentage: (components.uBubble / total) * 100,
        description: '阳极底掌气泡膜导致的电阻压降',
      },
      {
        name: '欧姆压降',
        value: components.uOhmic,
        percentage: (components.uOhmic / total) * 100,
        description: `熔盐电解质欧姆压降（极距${params.poleDistance}cm）`,
      },
      {
        name: '阳极效应',
        value: components.uAnodeEffect,
        percentage: (components.uAnodeEffect / total) * 100,
        description: 'PFC 气体析出导致的电压飙升',
      },
    ]
  }
}
