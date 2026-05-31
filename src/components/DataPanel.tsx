import { Zap, Flame, Thermometer, Battery, Activity, Gauge, Ruler, AlertTriangle } from 'lucide-react'
import { useSimulationStore } from '@/hooks/useSimulationStore'

interface DataCardProps {
  icon: React.ReactNode
  label: string
  value: string
  unit: string
  accent: string
  isAlert?: boolean
  trend?: 'up' | 'down' | 'stable'
}

function DataCard({ icon, label, value, unit, accent, isAlert, trend }: DataCardProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl p-2.5 border transition-all duration-300 ${
        isAlert
          ? 'border-orange-500/50 bg-orange-950/30 shadow-lg shadow-orange-500/10'
          : 'border-gray-700/50 bg-gray-800/40'
      }`}
    >
      <div className="flex items-center gap-1.5 mb-1">
        <span style={{ color: accent }}>{icon}</span>
        <span className="text-[10px] text-gray-400 uppercase tracking-wider">{label}</span>
        {trend === 'up' && <span className="text-[9px] text-orange-400">↑</span>}
        {trend === 'down' && <span className="text-[9px] text-green-400">↓</span>}
      </div>
      <div className="flex items-baseline gap-1">
        <span
          className={`text-xl font-bold font-oxanium tabular-nums ${
            isAlert ? 'text-orange-400 animate-pulse' : ''
          }`}
          style={isAlert ? {} : { color: accent }}
        >
          {value}
        </span>
        <span className="text-[10px] text-gray-500">{unit}</span>
      </div>
      {isAlert && (
        <div
          className="absolute top-0 right-0 w-12 h-12 rounded-full blur-2xl"
          style={{ background: 'rgba(255, 107, 53, 0.2)' }}
        />
      )}
    </div>
  )
}

export default function DataPanel() {
  const cellVoltage = useSimulationStore((s) => s.cellVoltage)
  const energyKWhPerTon = useSimulationStore((s) => s.energyKWhPerTon)
  const aeFrequency = useSimulationStore((s) => s.aeFrequency)
  const currentEfficiency = useSimulationStore((s) => s.currentEfficiency)
  const temperature = useSimulationStore((s) => s.temperature)
  const currentKA = useSimulationStore((s) => s.currentKA)
  const poleDistance = useSimulationStore((s) => s.poleDistance)
  const aeEventCount = useSimulationStore((s) => s.aeEventCount)
  const isAnodeEffect = useSimulationStore((s) => s.isAnodeEffect)
  const currentDensity = useSimulationStore((s) => s.currentDensity)
  const criticalDensity = useSimulationStore((s) => s.criticalDensity)

  const densityAlert = currentDensity > criticalDensity

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <DataCard
          icon={<Battery size={12} />}
          label="槽电压"
          value={cellVoltage.toFixed(2)}
          unit="V"
          accent="#4fc3f7"
          isAlert={isAnodeEffect}
          trend={poleDistance > 5 ? 'up' : poleDistance < 5 ? 'down' : 'stable'}
        />
        <DataCard
          icon={<Zap size={12} />}
          label="能耗"
          value={energyKWhPerTon.toFixed(0)}
          unit="kWh/t"
          accent="#ffd54f"
          isAlert={energyKWhPerTon > 15000}
        />
        <DataCard
          icon={<Flame size={12} />}
          label="效应频率"
          value={aeFrequency.toFixed(2)}
          unit="次/天"
          accent="#ff6b35"
          isAlert={aeFrequency > 1}
        />
        <DataCard
          icon={<Activity size={12} />}
          label="电流效率"
          value={(currentEfficiency * 100).toFixed(1)}
          unit="%"
          accent="#66bb6a"
          isAlert={currentEfficiency < 0.85}
        />
        <DataCard
          icon={<Thermometer size={12} />}
          label="槽温"
          value={temperature.toFixed(0)}
          unit="℃"
          accent="#ef5350"
          isAlert={temperature > 980}
        />
        <DataCard
          icon={<Gauge size={12} />}
          label="系列电流"
          value={currentKA.toFixed(0)}
          unit="kA"
          accent="#ab47bc"
        />
        <DataCard
          icon={<Ruler size={12} />}
          label="极距"
          value={poleDistance.toFixed(1)}
          unit="cm"
          accent="#ce93d8"
          trend={poleDistance > 5 ? 'up' : poleDistance < 5 ? 'down' : 'stable'}
        />
        <DataCard
          icon={<AlertTriangle size={12} />}
          label="电流密度"
          value={currentDensity.toFixed(2)}
          unit="A/cm²"
          accent={densityAlert ? '#ff9800' : '#90a4ae'}
          isAlert={densityAlert}
        />
        <DataCard
          icon={<Zap size={12} />}
          label="效应次数"
          value={aeEventCount.toString()}
          unit="次"
          accent={aeEventCount > 0 ? '#ff5722' : '#78909c'}
          isAlert={aeEventCount > 0}
        />
      </div>
    </div>
  )
}
