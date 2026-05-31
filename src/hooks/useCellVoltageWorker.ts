import { useRef, useCallback, useEffect, useState } from 'react'
import type {
  WorkerMessageType,
  WorkerRequest,
  WorkerResponse,
  VoltageCalculationPayload,
  VoltageCalculationResult,
  BatchCalculationPayload,
  SteadyStatePayload,
  SteadyStateResult,
  EnergyBenchmarkPayload,
  EnergyBenchmarkResult,
} from '../workers/cellVoltage.worker'

type RequestCallback = (response: WorkerResponse) => void

export function useCellVoltageWorker() {
  const workerRef = useRef<Worker | null>(null)
  const callbacksRef = useRef<Map<string, RequestCallback>>(new Map())
  const [isReady, setIsReady] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)

  useEffect(() => {
    const worker = new Worker(new URL('../workers/cellVoltage.worker', import.meta.url), {
      type: 'module',
    })

    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const { id } = e.data
      const callback = callbacksRef.current.get(id)
      if (callback) {
        callback(e.data)
        callbacksRef.current.delete(id)
      }
      if (callbacksRef.current.size === 0) {
        setIsProcessing(false)
      }
    }

    worker.onerror = (error) => {
      console.error('Worker error:', error)
      setIsProcessing(false)
    }

    workerRef.current = worker

    sendRequest('INIT', {}).then(() => {
      setIsReady(true)
    })

    return () => {
      worker.terminate()
      workerRef.current = null
      callbacksRef.current.clear()
      setIsReady(false)
    }
  }, [])

  const sendRequest = useCallback(<T, R>(type: WorkerMessageType, payload: T): Promise<R> => {
    return new Promise((resolve, reject) => {
      if (!workerRef.current) {
        reject(new Error('Worker not initialized'))
        return
      }

      const id = `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

      callbacksRef.current.set(id, (response: WorkerResponse) => {
        if (response.success) {
          resolve(response.payload as R)
        } else {
          reject(new Error(response.error || 'Unknown error'))
        }
      })

      setIsProcessing(true)

      const request: WorkerRequest = { type, id, payload }
      workerRef.current.postMessage(request)
    })
  }, [])

  const calculateVoltage = useCallback(
    (payload: VoltageCalculationPayload): Promise<VoltageCalculationResult> => {
      return sendRequest<VoltageCalculationPayload, VoltageCalculationResult>('CALCULATE_VOLTAGE', payload)
    },
    [sendRequest]
  )

  const calculateBatch = useCallback(
    (payload: BatchCalculationPayload): Promise<VoltageCalculationResult[]> => {
      return sendRequest<BatchCalculationPayload, VoltageCalculationResult[]>('CALCULATE_BATCH', payload)
    },
    [sendRequest]
  )

  const findSteadyState = useCallback(
    (payload: SteadyStatePayload): Promise<SteadyStateResult> => {
      return sendRequest<SteadyStatePayload, SteadyStateResult>('FIND_STEADY_STATE', payload)
    },
    [sendRequest]
  )

  const calculateEnergyBenchmark = useCallback(
    (payload: EnergyBenchmarkPayload): Promise<EnergyBenchmarkResult> => {
      return sendRequest<EnergyBenchmarkPayload, EnergyBenchmarkResult>('CALCULATE_ENERGY_BENCHMARK', payload)
    },
    [sendRequest]
  )

  return {
    isReady,
    isProcessing,
    calculateVoltage,
    calculateBatch,
    findSteadyState,
    calculateEnergyBenchmark,
  }
}
