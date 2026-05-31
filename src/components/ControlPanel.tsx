import { Play, Pause, RotateCcw, Ruler } from 'lucide-react'
import { useSimulationStore } from '@/hooks/useSimulationStore'

export default function ControlPanel() {
  const currentKA = useSimulationStore((s) => s.currentKA)
  const aluminaConc = useSimulationStore((s) => s.aluminaConc)
  const poleDistance = useSimulationStore((s) => s.poleDistance)
  const isRunning = useSimulationStore((s) => s.isRunning)
  const isAnodeEffect = useSimulationStore((s) => s.isAnodeEffect)
  const aeEventCount = useSimulationStore((s) => s.aeEventCount)
  const currentDensity = useSimulationStore((s) => s.currentDensity)
  const criticalDensity = useSimulationStore((s) => s.criticalDensity)
  const setCurrentKA = useSimulationStore((s) => s.setCurrentKA)
  const setAluminaConc = useSimulationStore((s) => s.setAluminaConc)
  const setPoleDistance = useSimulationStore((s) => s.setPoleDistance)
  const toggleRunning = useSimulationStore((s) => s.toggleRunning)
  const reset = useSimulationStore((s) => s.reset)

  const nearAeThreshold = aluminaConc < 2.5 && currentDensity > criticalDensity * 0.8

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-700/50 bg-gray-800/40 p-4">
        <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3 font-oxanium">工艺参数调节</h3>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-sm text-gray-300">系列电流</label>
              <span className={`font-oxanium text-sm font-bold ${isAnodeEffect ? 'text-orange-400' : 'text-blue-300'}`}>
                {currentKA.toFixed(0)} kA
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="500"
              step="5"
              value={currentKA}
              onChange={(e) => setCurrentKA(Number(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #4fc3f7 0%, #4fc3f7 ${((currentKA - 50) / 450) * 100}%, #2d3748 ${((currentKA - 50) / 450) * 100}%, #2d3748 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
              <span>50</span>
              <span>500</span>
            </div>
            <div className="text-[9px] text-gray-500 mt-1 font-oxanium">
              电流密度: <span className={currentDensity > criticalDensity ? 'text-orange-400' : 'text-gray-400'}>{currentDensity.toFixed(2)} A/cm²</span>
              <span className="text-gray-600"> / 临界 {criticalDensity.toFixed(2)}</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-sm text-gray-300">氧化铝浓度</label>
              <span
                className={`font-oxanium text-sm font-bold ${
                  aluminaConc < 2 ? 'text-red-400' : aluminaConc < 3 ? 'text-orange-400' : 'text-green-300'
                }`}
              >
                {aluminaConc.toFixed(1)} wt%
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="8"
              step="0.1"
              value={aluminaConc}
              onChange={(e) => setAluminaConc(Number(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #ff6b35 0%, #66bb6a ${((aluminaConc - 0.5) / 7.5) * 100}%, #66bb6a ${((aluminaConc - 0.5) / 7.5) * 100}%, #2d3748 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
              <span>0.5</span>
              <span className="text-orange-500">⚠ 临界2.0</span>
              <span>8.0</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-sm text-gray-300 flex items-center gap-1.5">
                <Ruler size={13} className="text-purple-400" />
                极距
              </label>
              <span className="font-oxanium text-sm font-bold text-purple-300">
                {poleDistance.toFixed(1)} cm
              </span>
            </div>
            <input
              type="range"
              min="3"
              max="7"
              step="0.1"
              value={poleDistance}
              onChange={(e) => setPoleDistance(Number(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #ab47bc 0%, #ab47bc ${((poleDistance - 3) / 4) * 100}%, #2d3748 ${((poleDistance - 3) / 4) * 100}%, #2d3748 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
              <span>3.0</span>
              <span>5.0 (推荐)</span>
              <span>7.0</span>
            </div>
            <div className="text-[9px] text-gray-500 mt-1 font-oxanium">
              欧姆压降与极距成正比 · 极距增大 → 槽电压升高 → 能耗增加
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-gray-700/50 bg-gray-800/40 p-4">
        <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-3 font-oxanium">模拟控制</h3>
        <div className="flex gap-2">
          <button
            onClick={toggleRunning}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-oxanium text-sm font-semibold transition-all duration-200 ${
              isRunning
                ? 'bg-orange-600/80 hover:bg-orange-500/90 text-white shadow-lg shadow-orange-600/20'
                : 'bg-blue-600/80 hover:bg-blue-500/90 text-white shadow-lg shadow-blue-600/20'
            }`}
          >
            {isRunning ? <Pause size={16} /> : <Play size={16} />}
            {isRunning ? '暂停' : '启动'}
          </button>
          <button
            onClick={reset}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-oxanium text-sm font-semibold bg-gray-700/60 hover:bg-gray-600/80 text-gray-300 transition-all duration-200"
          >
            <RotateCcw size={16} />
            重置
          </button>
        </div>
        {aeEventCount > 0 && (
          <div className="mt-2 text-[10px] text-orange-400 font-oxanium text-center">
            ⚡ 本次运行已触发 {aeEventCount} 次阳极效应
          </div>
        )}
      </div>

      {nearAeThreshold && !isAnodeEffect && (
        <div className="rounded-xl border border-yellow-500/40 bg-yellow-950/30 p-3">
          <p className="text-yellow-400 text-xs font-oxanium">
            ⚠ 接近阳极效应阈值
          </p>
          <p className="text-yellow-300/70 text-[10px] mt-1">
            电流密度 {currentDensity.toFixed(2)} &gt; 临界 {criticalDensity.toFixed(2)} A/cm²
          </p>
        </div>
      )}

      {isAnodeEffect && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-3 animate-pulse">
          <p className="text-red-400 text-xs font-oxanium">
            ⚡ 阳极效应已触发 ({aluminaConc.toFixed(1)}% &lt; 2.0%)
          </p>
          <p className="text-red-300/70 text-[10px] mt-1">
            槽电压急剧升高，能耗大幅增加，请提高氧化铝浓度
          </p>
        </div>
      )}
    </div>
  )
}
