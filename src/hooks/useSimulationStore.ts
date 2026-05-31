import { create } from 'zustand'
import {
  CellVoltageModel,
  ProcessParams,
  CellVoltageResult,
  AeFrequencyResult,
  VoltageComponents,
  calculateCurrentDensity,
  calculateCriticalDensity,
} from '../models/cellVoltageModel'

export interface Bubble {
  id: number
  x: number
  y: number
  size: number
  speed: number
  opacity: number
  wobble: number
  wobbleSpeed: number
}

export interface VoltagePoint {
  time: number
  voltage: number
  isAnodeEffect: boolean
}

export interface VoltageBreakdownItem {
  name: string
  value: number
  percentage: number
  description: string
}

export interface SimulationState {
  currentKA: number
  aluminaConc: number
  poleDistance: number
  cellVoltage: number
  energyKWhPerTon: number
  aeFrequency: number
  aeEventCount: number
  currentEfficiency: number
  temperature: number
  isAnodeEffect: boolean
  wasAnodeEffect: boolean
  isRunning: boolean
  bubbles: Bubble[]
  voltageHistory: VoltagePoint[]
  simulationTime: number
  nextBubbleId: number
  voltageComponents: VoltageComponents
  currentDensity: number
  criticalDensity: number

  setCurrentKA: (value: number) => void
  setAluminaConc: (value: number) => void
  setPoleDistance: (value: number) => void
  toggleRunning: () => void
  reset: () => void
  tick: (dt: number) => void
  getVoltageBreakdown: () => VoltageBreakdownItem[]
  getProcessParams: () => ProcessParams
}

function spawnBubbles(currentKA: number, existingCount: number): Bubble[] {
  const maxBubbles = Math.floor(currentKA / 10)
  if (existingCount >= maxBubbles) return []

  const count = Math.min(3, maxBubbles - existingCount)
  const newBubbles: Bubble[] = []

  for (let i = 0; i < count; i++) {
    newBubbles.push({
      id: Date.now() + Math.random() * 10000,
      x: 0.1 + Math.random() * 0.8,
      y: 0,
      size: 3 + 2 * (currentKA / 300) + Math.random() * 3,
      speed: 0.15 + Math.random() * 0.1,
      opacity: 0.4 + Math.random() * 0.3,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 1 + Math.random() * 2,
    })
  }

  return newBubbles
}

const cellModel = new CellVoltageModel()

const initialParams: ProcessParams = {
  currentKA: 300,
  aluminaConc: 4.0,
  poleDistance: 5.0,
}

const initialVoltageResult = cellModel.step(initialParams, false)

export const useSimulationStore = create<SimulationState>((set, get) => ({
  currentKA: initialParams.currentKA,
  aluminaConc: initialParams.aluminaConc,
  poleDistance: initialParams.poleDistance,
  cellVoltage: initialVoltageResult.voltageResult.components.total,
  energyKWhPerTon: initialVoltageResult.energyKWhPerTon,
  aeFrequency: initialVoltageResult.aeFrequencyResult.frequency,
  aeEventCount: 0,
  currentEfficiency: initialVoltageResult.currentEfficiency,
  temperature: initialVoltageResult.temperature,
  isAnodeEffect: initialVoltageResult.voltageResult.isAnodeEffect,
  wasAnodeEffect: false,
  isRunning: false,
  bubbles: [],
  voltageHistory: [],
  simulationTime: 0,
  nextBubbleId: 1,
  voltageComponents: initialVoltageResult.voltageResult.components,
  currentDensity: initialVoltageResult.voltageResult.currentDensity,
  criticalDensity: initialVoltageResult.voltageResult.criticalDensity,

  setCurrentKA: (value: number) => set({ currentKA: value }),
  setAluminaConc: (value: number) => set({ aluminaConc: value }),
  setPoleDistance: (value: number) => set({ poleDistance: value }),

  toggleRunning: () => set((state) => ({ isRunning: !state.isRunning })),

  reset: () => {
    cellModel.reset()
    const resetResult = cellModel.step(initialParams, false)
    set({
      currentKA: initialParams.currentKA,
      aluminaConc: initialParams.aluminaConc,
      poleDistance: initialParams.poleDistance,
      cellVoltage: resetResult.voltageResult.components.total,
      energyKWhPerTon: resetResult.energyKWhPerTon,
      aeFrequency: resetResult.aeFrequencyResult.frequency,
      aeEventCount: 0,
      currentEfficiency: resetResult.currentEfficiency,
      temperature: resetResult.temperature,
      isAnodeEffect: resetResult.voltageResult.isAnodeEffect,
      wasAnodeEffect: false,
      isRunning: false,
      bubbles: [],
      voltageHistory: [],
      simulationTime: 0,
      voltageComponents: resetResult.voltageResult.components,
      currentDensity: resetResult.voltageResult.currentDensity,
      criticalDensity: resetResult.voltageResult.criticalDensity,
    })
  },

  tick: (dt: number) => {
    const state = get()
    if (!state.isRunning) return

    const params: ProcessParams = {
      currentKA: state.currentKA,
      aluminaConc: state.aluminaConc,
      poleDistance: state.poleDistance,
    }

    const modelResult = cellModel.step(params, state.isAnodeEffect, dt)

    let updatedBubbles = state.bubbles
      .map((b) => ({
        ...b,
        y: modelResult.voltageResult.isAnodeEffect
          ? b.y + b.speed * dt * 0.05
          : b.y + b.speed * dt,
        x: b.x + Math.sin(b.wobble + state.simulationTime * b.wobbleSpeed) * 0.002,
        wobble: b.wobble + dt * b.wobbleSpeed,
        opacity: modelResult.voltageResult.isAnodeEffect
          ? 0.6 + Math.sin(state.simulationTime * 8) * 0.3
          : b.opacity * (1 - b.y * 0.3),
        size: modelResult.voltageResult.isAnodeEffect
          ? b.size * (1 + Math.sin(state.simulationTime * 6) * 0.2)
          : b.size,
      }))
      .filter((b) => b.y < 1.0 && b.opacity > 0.05)

    const newBubbles = spawnBubbles(state.currentKA, updatedBubbles.length)
    updatedBubbles = [...updatedBubbles, ...newBubbles]

    const newPoint: VoltagePoint = {
      time: state.simulationTime,
      voltage: modelResult.voltageResult.components.total,
      isAnodeEffect: modelResult.voltageResult.isAnodeEffect,
    }
    const maxHistory = 300
    const updatedHistory =
      state.voltageHistory.length >= maxHistory
        ? [...state.voltageHistory.slice(state.voltageHistory.length - maxHistory + 1), newPoint]
        : [...state.voltageHistory, newPoint]

    set({
      cellVoltage: modelResult.voltageResult.components.total,
      isAnodeEffect: modelResult.voltageResult.isAnodeEffect,
      wasAnodeEffect: state.isAnodeEffect,
      currentEfficiency: modelResult.currentEfficiency,
      aeFrequency: modelResult.aeFrequencyResult.frequency,
      aeEventCount: modelResult.aeEventCount,
      temperature: modelResult.temperature,
      energyKWhPerTon: modelResult.energyKWhPerTon,
      bubbles: updatedBubbles,
      voltageHistory: updatedHistory,
      simulationTime: state.simulationTime + dt,
      voltageComponents: modelResult.voltageResult.components,
      currentDensity: modelResult.voltageResult.currentDensity,
      criticalDensity: modelResult.voltageResult.criticalDensity,
    })
  },

  getVoltageBreakdown: (): VoltageBreakdownItem[] => {
    const state = get()
    const params: ProcessParams = {
      currentKA: state.currentKA,
      aluminaConc: state.aluminaConc,
      poleDistance: state.poleDistance,
    }
    return cellModel.getVoltageBreakdown(params, state.isAnodeEffect)
  },

  getProcessParams: (): ProcessParams => {
    const state = get()
    return {
      currentKA: state.currentKA,
      aluminaConc: state.aluminaConc,
      poleDistance: state.poleDistance,
    }
  },
}))
