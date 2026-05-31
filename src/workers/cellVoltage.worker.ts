import {
  ProcessParams,
  CellVoltageResult,
  AeFrequencyResult,
  calculateCellVoltage,
  calculateAeFrequency,
  calculateCurrentEfficiency,
  calculateTemperature,
  calculateEnergyConsumption,
  VoltageComponents,
} from '../models/cellVoltageModel'

export type WorkerMessageType =
  | 'INIT'
  | 'CALCULATE_VOLTAGE'
  | 'CALCULATE_BATCH'
  | 'FIND_STEADY_STATE'
  | 'CALCULATE_ENERGY_BENCHMARK'

export interface WorkerRequest {
  type: WorkerMessageType
  id: string
  payload?: unknown
}

export interface WorkerResponse {
  type: WorkerMessageType
  id: string
  success: boolean
  payload?: unknown
  error?: string
}

export interface VoltageCalculationPayload {
  params: ProcessParams
  prevIsAnodeEffect: boolean
  dt?: number
}

export interface VoltageCalculationResult {
  voltageResult: CellVoltageResult
  aeFrequencyResult: AeFrequencyResult
  currentEfficiency: number
  temperature: number
  energyKWhPerTon: number
}

export interface BatchCalculationPayload {
  paramSets: { params: ProcessParams; prevIsAnodeEffect: boolean }[]
}

export interface SteadyStatePayload {
  baseParams: ProcessParams
  targetVoltage?: number
  maxIterations?: number
  tolerance?: number
}

export interface SteadyStateResult {
  params: ProcessParams
  voltageResult: CellVoltageResult
  iterations: number
  converged: boolean
}

export interface EnergyBenchmarkPayload {
  currentParams: ProcessParams
}

export interface EnergyBenchmarkResult {
  current: {
    energyKWhPerTon: number
    cellVoltage: number
    currentEfficiency: number
  }
  benchmarks: {
    bestPractice: number
    industryAverage: number
    theoreticalMinimum: number
  }
  comparison: {
    vsBestPractice: number
    vsIndustryAverage: number
    vsTheoretical: number
    savingsPotential: number
  }
  recommendations: string[]
}

let aeEventCount = 0

function handleVoltageCalculation(payload: VoltageCalculationPayload): VoltageCalculationResult {
  const voltageResult = calculateCellVoltage(payload.params, payload.prevIsAnodeEffect)
  const aeFrequencyResult = calculateAeFrequency(payload.params)
  const currentEfficiency = calculateCurrentEfficiency(payload.params)
  const temperature = calculateTemperature(payload.params, voltageResult.isAnodeEffect)
  const energyKWhPerTon = calculateEnergyConsumption(voltageResult.components.total, currentEfficiency)

  if (!payload.prevIsAnodeEffect && voltageResult.isAnodeEffect) {
    aeEventCount++
  }

  return {
    voltageResult,
    aeFrequencyResult,
    currentEfficiency,
    temperature,
    energyKWhPerTon,
  }
}

function handleBatchCalculation(payload: BatchCalculationPayload): VoltageCalculationResult[] {
  return payload.paramSets.map((set) =>
    handleVoltageCalculation({
      params: set.params,
      prevIsAnodeEffect: set.prevIsAnodeEffect,
    })
  )
}

function handleSteadyState(payload: SteadyStatePayload): SteadyStateResult {
  const { baseParams, maxIterations = 50, tolerance = 0.01 } = payload
  let params = { ...baseParams }
  let prevVoltage = 0
  let iterations = 0
  let converged = false
  let voltageResult = calculateCellVoltage(params, false)

  for (let i = 0; i < maxIterations; i++) {
    iterations = i + 1
    const voltageDiff = Math.abs(voltageResult.components.total - prevVoltage)

    if (voltageDiff < tolerance) {
      converged = true
      break
    }

    prevVoltage = voltageResult.components.total
    voltageResult = calculateCellVoltage(params, voltageResult.isAnodeEffect)
  }

  return {
    params,
    voltageResult,
    iterations,
    converged,
  }
}

function handleEnergyBenchmark(payload: EnergyBenchmarkPayload): EnergyBenchmarkResult {
  const { currentParams } = payload
  const voltageResult = calculateCellVoltage(currentParams, false)
  const currentEfficiency = calculateCurrentEfficiency(currentParams)
  const energyKWhPerTon = calculateEnergyConsumption(voltageResult.components.total, currentEfficiency)

  const benchmarks = {
    bestPractice: 12500,
    industryAverage: 13500,
    theoreticalMinimum: 9500,
  }

  const comparison = {
    vsBestPractice: energyKWhPerTon - benchmarks.bestPractice,
    vsIndustryAverage: energyKWhPerTon - benchmarks.industryAverage,
    vsTheoretical: energyKWhPerTon - benchmarks.theoreticalMinimum,
    savingsPotential: Math.max(0, energyKWhPerTon - benchmarks.bestPractice),
  }

  const recommendations: string[] = []

  if (currentParams.poleDistance > 5.5) {
    recommendations.push(`极距(${currentParams.poleDistance.toFixed(1)}cm)偏高，建议降至4.5-5.0cm以降低欧姆压降`)
  }

  if (currentParams.currentKA > 400) {
    recommendations.push(`电流(${currentParams.currentKA}kA)偏高，考虑优化电流效率`)
  }

  if (currentParams.aluminaConc < 2.5) {
    recommendations.push(`氧化铝浓度(${currentParams.aluminaConc.toFixed(1)}%)偏低，注意阳极效应风险`)
  }

  if (currentEfficiency < 0.9) {
    recommendations.push(`电流效率(${(currentEfficiency * 100).toFixed(1)}%)偏低，建议检查工艺条件`)
  }

  if (recommendations.length === 0) {
    recommendations.push('当前工艺参数处于较佳状态，继续保持')
  }

  return {
    current: {
      energyKWhPerTon,
      cellVoltage: voltageResult.components.total,
      currentEfficiency,
    },
    benchmarks,
    comparison,
    recommendations,
  }
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { type, id, payload } = e.data

  try {
    let result: unknown

    switch (type) {
      case 'INIT':
        aeEventCount = 0
        result = { initialized: true, timestamp: Date.now() }
        break

      case 'CALCULATE_VOLTAGE':
        result = handleVoltageCalculation(payload as VoltageCalculationPayload)
        break

      case 'CALCULATE_BATCH':
        result = handleBatchCalculation(payload as BatchCalculationPayload)
        break

      case 'FIND_STEADY_STATE':
        result = handleSteadyState(payload as SteadyStatePayload)
        break

      case 'CALCULATE_ENERGY_BENCHMARK':
        result = handleEnergyBenchmark(payload as EnergyBenchmarkPayload)
        break

      default:
        throw new Error(`Unknown message type: ${type}`)
    }

    const response: WorkerResponse = {
      type,
      id,
      success: true,
      payload: result,
    }

    self.postMessage(response)
  } catch (error) {
    const response: WorkerResponse = {
      type,
      id,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }

    self.postMessage(response)
  }
}

export {}
