import { useState, useEffect, useCallback } from 'react'
import { Save, History, Trash2, X, Zap, AlertTriangle } from 'lucide-react'
import { useSimulationStore } from '@/hooks/useSimulationStore'

interface Snapshot {
  id: number
  currentKA: number
  aluminaConc: number
  poleDistance: number
  cellVoltage: number
  energyKWhPerTon: number
  aeFrequency: number
  aeEventCount: number
  isAnodeEffect: boolean
  currentEfficiency: number
  temperature: number
  createdAt: string
}

export default function SnapshotPanel() {
  const [showHistory, setShowHistory] = useState(false)
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const currentKA = useSimulationStore((s) => s.currentKA)
  const aluminaConc = useSimulationStore((s) => s.aluminaConc)
  const poleDistance = useSimulationStore((s) => s.poleDistance)
  const cellVoltage = useSimulationStore((s) => s.cellVoltage)
  const energyKWhPerTon = useSimulationStore((s) => s.energyKWhPerTon)
  const aeFrequency = useSimulationStore((s) => s.aeFrequency)
  const aeEventCount = useSimulationStore((s) => s.aeEventCount)
  const isAnodeEffect = useSimulationStore((s) => s.isAnodeEffect)
  const currentEfficiency = useSimulationStore((s) => s.currentEfficiency)
  const temperature = useSimulationStore((s) => s.temperature)

  const fetchSnapshots = useCallback(async () => {
    try {
      const res = await fetch('/api/snapshots?limit=20')
      if (res.ok) {
        const data = await res.json()
        setSnapshots(data)
      }
    } catch {
      setSnapshots([])
    }
  }, [])

  useEffect(() => {
    if (showHistory) fetchSnapshots()
  }, [showHistory, fetchSnapshots])

  const handleSave = async () => {
    setSaving(true)
    setMessage('')
    try {
      const res = await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentKA,
          aluminaConc,
          poleDistance,
          cellVoltage,
          energyKWhPerTon,
          aeFrequency,
          aeEventCount,
          isAnodeEffect,
          currentEfficiency,
          temperature,
        }),
      })
      if (res.ok) {
        setMessage('✓ 快照已保存')
        setTimeout(() => setMessage(''), 2000)
      } else {
        setMessage('✗ 保存失败')
      }
    } catch {
      setMessage('✗ 连接失败')
    }
    setSaving(false)
  }

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/snapshots/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setSnapshots((prev) => prev.filter((s) => s.id !== id))
      }
    } catch {
      // ignore
    }
  }

  const totalAeEvents = snapshots.reduce((sum, s) => sum + (s.aeEventCount || 0), 0)

  return (
    <div className="rounded-xl border border-gray-700/50 bg-gray-800/40 p-4">
      <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3 font-oxanium">能耗快照</h3>

      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg font-oxanium text-xs font-semibold bg-emerald-700/60 hover:bg-emerald-600/80 text-emerald-200 transition-all duration-200 disabled:opacity-50"
        >
          <Save size={14} />
          保存快照
        </button>
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-oxanium text-xs font-semibold bg-gray-700/60 hover:bg-gray-600/80 text-gray-300 transition-all duration-200"
        >
          <History size={14} />
          历史
        </button>
      </div>

      {message && (
        <p className={`mt-2 text-xs font-oxanium ${message.startsWith('✓') ? 'text-emerald-400' : 'text-red-400'}`}>
          {message}
        </p>
      )}

      {showHistory && (
        <div className="mt-3 max-h-64 overflow-y-auto space-y-2 scrollbar-thin">
          {snapshots.length === 0 ? (
            <p className="text-gray-500 text-xs text-center py-4">暂无快照记录</p>
          ) : (
            <>
              <div className="flex justify-between text-[10px] text-gray-500 px-1">
                <span>共 {snapshots.length} 条记录</span>
                <span>效应事件累计: <b className="text-orange-400">{totalAeEvents}</b> 次</span>
              </div>
              {snapshots.map((s) => (
                <div
                  key={s.id}
                  className={`group relative rounded-lg border p-2.5 hover:border-gray-600/60 transition-all ${
                    s.isAnodeEffect
                      ? 'border-orange-500/40 bg-orange-950/20'
                      : 'border-gray-700/40 bg-gray-900/40'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[10px] text-gray-500 font-oxanium">
                          {new Date(s.createdAt).toLocaleString('zh-CN')}
                        </p>
                        {s.isAnodeEffect && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-400 text-[9px] font-oxanium">
                            <Zap size={8} />
                            效应中
                          </span>
                        )}
                        {(s.aeEventCount ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-500/10 text-red-400 text-[9px] font-oxanium">
                            <AlertTriangle size={8} />
                            {s.aeEventCount}次效应
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px]">
                        <span className="text-gray-400">电流: <b className="text-blue-300">{s.currentKA}kA</b></span>
                        <span className="text-gray-400">Al₂O₃: <b className="text-green-300">{s.aluminaConc}%</b></span>
                        <span className="text-gray-400">极距: <b className="text-purple-300">{s.poleDistance?.toFixed(1) || '5.0'}cm</b></span>
                        <span className="text-gray-400">电压: <b className="text-cyan-300">{s.cellVoltage.toFixed(2)}V</b></span>
                        <span className="text-gray-400">能耗: <b className="text-yellow-300">{s.energyKWhPerTon.toFixed(0)}</b></span>
                        <span className="text-gray-400">效应: <b className="text-orange-300">{s.aeFrequency.toFixed(1)}/天</b></span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(s.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-gray-500 hover:text-red-400 transition-all"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
          <button
            onClick={() => setShowHistory(false)}
            className="w-full flex items-center justify-center gap-1 py-1.5 text-gray-500 hover:text-gray-300 text-xs transition-all"
          >
            <X size={12} />
            关闭
          </button>
        </div>
      )}
    </div>
  )
}
