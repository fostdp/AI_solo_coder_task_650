import CellProfileView from '@/components/CellProfileView'
import VoltageChart from '@/components/VoltageChart'
import DataPanel from '@/components/DataPanel'
import ControlPanel from '@/components/ControlPanel'
import SnapshotPanel from '@/components/SnapshotPanel'
import AnodeEffectAlert from '@/components/AnodeEffectAlert'
import EnergyBenchmark from '@/components/EnergyBenchmark'

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0f1219] text-gray-200 flex flex-col">
      <header className="border-b border-gray-800/60 bg-[#12161f]/80 backdrop-blur-sm px-5 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <span className="text-white text-sm font-bold font-oxanium">Al</span>
          </div>
          <div>
            <h1 className="font-oxanium text-base font-bold tracking-wide text-gray-100">
              熔盐电解炼铝模拟
            </h1>
            <p className="text-[10px] text-gray-500 font-oxanium tracking-wider">
              HALL-HÉROULT PROCESS SIMULATOR
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-[10px] text-gray-600 font-oxanium hidden sm:block">
            霍尔-埃鲁法 · Na₃AlF₆熔盐 · 960℃
          </span>
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-sm shadow-emerald-500/50" />
        </div>
      </header>

      <main className="flex-1 flex flex-col xl:flex-row gap-3 p-3 min-h-0">
        <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
          <div className="flex-1 rounded-xl border border-gray-800/50 bg-[#12161f] overflow-hidden min-h-[320px] relative">
            <CellProfileView />
          </div>
          <div className="h-[160px] shrink-0 rounded-xl border border-gray-800/50 bg-[#12161f] overflow-hidden">
            <VoltageChart />
          </div>
        </div>

        <div className="w-full xl:w-[340px] shrink-0 flex flex-col gap-3 overflow-y-auto">
          <DataPanel />
          <AnodeEffectAlert />
          <ControlPanel />
          <EnergyBenchmark />
          <SnapshotPanel />

          <div className="rounded-xl border border-gray-700/30 bg-gray-800/20 p-3">
            <h3 className="text-[10px] text-gray-500 uppercase tracking-wider font-oxanium mb-2">模型说明</h3>
            <div className="space-y-1 text-[10px] text-gray-600 leading-relaxed">
              <p>U = U<sub>dec</sub> + U<sub>an</sub> + U<sub>cat</sub> + U<sub>bub</sub> + U<sub>ohm</sub></p>
              <p>阳极效应：Al₂O₃ &lt; 2.0wt% 且 电流密度 &gt; 临界值</p>
              <p>欧姆压降与极距成正比 · Web Worker 异步计算</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
