import { Fragment, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown } from 'lucide-react';
import {
  CPUS,
  GAMES,
  getGpuSeries,
  GPU_SERIES_ORDER,
  GPUS,
  GraphicsPreset,
  Resolution,
  SERIES_COLORS,
  UpscalerMode,
} from '../data/benchmarks';
import {
  computeAverageResults,
  formatDelta,
  PRESET_LABELS,
  RESOLUTION_LABELS,
} from '../utils/calc';
import { SegmentedControl } from './SegmentedControl';

interface RigConfig {
  cpuId: string;
  gpuId: string;
  ramTier: 'ddr5-5200' | 'ddr5-6000' | 'ddr5-7200';
}

const RAM_OPTIONS: Array<{ id: RigConfig['ramTier']; label: string; bonus: number; watts: number }> = [
  { id: 'ddr5-5200', label: 'DDR5-5200 CL40', bonus: 0.98, watts: 8 },
  { id: 'ddr5-6000', label: 'DDR5-6000 CL28', bonus: 1.03, watts: 10 },
  { id: 'ddr5-7200', label: 'DDR5-7200 CL34', bonus: 1.055, watts: 12 },
];

export function RigBuilderView() {
  const [rigA, setRigA] = useState<RigConfig>({
    cpuId: 'ryzen-7-9800x3d',
    gpuId: 'rtx-5080',
    ramTier: 'ddr5-6000',
  });
  const [rigB, setRigB] = useState<RigConfig>({
    cpuId: 'core-ultra-7-265k',
    gpuId: 'rtx-5070-ti',
    ramTier: 'ddr5-6000',
  });
  const [resolution, setResolution] = useState<Resolution>('1440p');
  const [preset, setPreset] = useState<GraphicsPreset>('ultra');
  const [upscaler, setUpscaler] = useState<UpscalerMode>('native');

  const evaluateRig = (cfg: RigConfig) => {
    const cpu = CPUS.find((c) => c.id === cfg.cpuId) ?? CPUS[0];
    const gpu = GPUS.find((g) => g.id === cfg.gpuId) ?? GPUS[0];
    const ram = RAM_OPTIONS.find((r) => r.id === cfg.ramTier) ?? RAM_OPTIONS[1];
    const results = computeAverageResults(GAMES, {
      cpu,
      gpu,
      resolution,
      preset,
      upscaler,
      ramBonus: ram.bonus,
    });
    const platformOverheadW = 65;
    const estSystemPowerW = results.avgPowerW + cpu.gamePowerW + ram.watts + platformOverheadW;
    const estComboPriceUsd = cpu.msrpUsd + gpu.msrpUsd;
    return { cpu, gpu, ram, ...results, estSystemPowerW, estComboPriceUsd };
  };

  const evalA = useMemo(() => evaluateRig(rigA), [rigA, resolution, preset, upscaler]);
  const evalB = useMemo(() => evaluateRig(rigB), [rigB, resolution, preset, upscaler]);

  const swapRigs = () => {
    const prevA = rigA;
    setRigA(rigB);
    setRigB(prevA);
  };

  const diffAvg = formatDelta(evalA.avgFps, evalB.avgFps);
  const diffLow1 = formatDelta(evalA.low1Fps, evalB.low1Fps);

  const renderBalanceLabel = (cpuBoundPct: number) => {
    if (cpuBoundPct >= 62) return 'Упор в процессор';
    if (cpuBoundPct >= 38) return 'Сбалансированная связка';
    return 'Упор в видеокарту';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="max-w-2xl py-2">
        <div className="text-[13px] font-medium text-[#0071E3] dark:text-[#409CFF]">
          Конструктор конфигураций
        </div>
        <h1
          className="mt-2 font-display text-[clamp(2rem,3.6vw,2.75rem)] font-bold leading-[1.08] tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]"
          style={{ textWrap: 'balance' }}
        >
          Сравнение связок CPU + GPU
        </h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
          Подберите две полные конфигурации, чтобы оценить прирост кадров, баланс нагрузки и итоговое энергопотребление в играх.
        </p>
      </section>

      {/* Side-by-side Rig Selectors */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
        {(
          [
            { label: 'Сборка A', cfg: rigA, setCfg: setRigA, evalData: evalA, color: SERIES_COLORS[0] },
            { label: 'Сборка B', cfg: rigB, setCfg: setRigB, evalData: evalB, color: SERIES_COLORS[1] },
          ] as const
        ).map((slot, idx) => (
          <Fragment key={slot.label}>
            {idx === 1 && (
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={swapRigs}
                  aria-label="Поменять сборки местами"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:border-[#0071E3]/50 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <div
              className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: slot.color }}
                      aria-hidden="true"
                    />
                    <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {slot.label}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                    CPU + GPU ≈ ${slot.evalData.estComboPriceUsd}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="relative">
                    <label className="block text-[11.5px] text-[#6E6E73] dark:text-[#98989D] mb-1">
                      Видеокарта
                    </label>
                    <select
                      value={slot.cfg.gpuId}
                      onChange={(e) => slot.setCfg({ ...slot.cfg, gpuId: e.target.value })}
                      className="w-full appearance-none rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] px-3.5 py-2.5 pr-9 text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3] cursor-pointer"
                    >
                      {GPU_SERIES_ORDER.map((series) => {
                        const list = GPUS.filter((g) => getGpuSeries(g) === series).sort(
                          (a, b) => b.rasterIndex1440 - a.rasterIndex1440
                        );
                        if (list.length === 0) return null;
                        return (
                          <optgroup key={series} label={series} className="bg-white dark:bg-[#1C1C1E]">
                            {list.map((g) => (
                              <option key={g.id} value={g.id} className="bg-white dark:bg-[#1C1C1E]">
                                {g.name} ({g.vramGb} ГБ) — ${g.msrpUsd}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 bottom-3 w-4 h-4 text-[#8E8E93]" />
                  </div>

                  <div className="relative">
                    <label className="block text-[11.5px] text-[#6E6E73] dark:text-[#98989D] mb-1">
                      Процессор
                    </label>
                    <select
                      value={slot.cfg.cpuId}
                      onChange={(e) => slot.setCfg({ ...slot.cfg, cpuId: e.target.value })}
                      className="w-full appearance-none rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] px-3.5 py-2.5 pr-9 text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3] cursor-pointer"
                    >
                      {CPUS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.pCoresLabel}) — ${c.msrpUsd}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 bottom-3 w-4 h-4 text-[#8E8E93]" />
                  </div>

                  <div className="relative">
                    <label className="block text-[11.5px] text-[#6E6E73] dark:text-[#98989D] mb-1">
                      Оперативная память
                    </label>
                    <select
                      value={slot.cfg.ramTier}
                      onChange={(e) =>
                        slot.setCfg({ ...slot.cfg, ramTier: e.target.value as RigConfig['ramTier'] })
                      }
                      className="w-full appearance-none rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] px-3.5 py-2.5 pr-9 text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3] cursor-pointer"
                    >
                      {RAM_OPTIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          32 ГБ {r.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 bottom-3 w-4 h-4 text-[#8E8E93]" />
                  </div>
                </div>
              </div>

              {/* Balance meter & key output */}
              <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Средний FPS</div>
                    <div className="font-display text-[32px] leading-none font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                      {slot.evalData.avgFps}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                    <div>1% Low: <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{slot.evalData.low1Fps} FPS</span></div>
                    <div className="mt-0.5">Система: ~{slot.evalData.estSystemPowerW} Вт</div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[12px] mb-1.5">
                    <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {renderBalanceLabel(slot.evalData.avgCpuBoundPct)}
                    </span>
                    <span className="font-mono tabular-nums text-[#6E6E73] dark:text-[#98989D]">
                      GPU {100 - slot.evalData.avgCpuBoundPct}% · CPU {slot.evalData.avgCpuBoundPct}%
                    </span>
                  </div>
                  <div className="flex h-2 w-full rounded-full overflow-hidden bg-black/[0.06] dark:bg-white/[0.08]">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${100 - slot.evalData.avgCpuBoundPct}%`,
                        backgroundColor: slot.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Fragment>
        ))}
      </section>

      {/* Shared settings toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            ariaLabel="Разрешение"
            value={resolution}
            onChange={setResolution}
            options={[
              { value: '1080p', label: '1080p' },
              { value: '1440p', label: '1440p' },
              { value: '4k', label: '4K' },
            ]}
          />
          <SegmentedControl
            ariaLabel="Качество графики"
            value={preset}
            onChange={setPreset}
            options={[
              { value: 'medium', label: 'Средние' },
              { value: 'high', label: 'Высокие' },
              { value: 'ultra', label: 'Ультра' },
              { value: 'ultra_rt', label: 'Ультра + RT' },
            ]}
          />
          <SegmentedControl
            ariaLabel="Масштабирование"
            value={upscaler}
            onChange={setUpscaler}
            options={[
              { value: 'native', label: 'Нативное' },
              { value: 'upscaled', label: 'DLSS / FSR' },
            ]}
          />
        </div>

        <div className="text-[13px] text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums">
          Сборка A vs B: <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{diffAvg.text}</span> (1% Low: {diffLow1.text})
        </div>
      </section>

      {/* Head-to-head games table */}
      <section className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Сравнение по играм — {RESOLUTION_LABELS[resolution]} · {PRESET_LABELS[preset]}
          </h2>
          <span className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
            Оценка основана на рекомендованных ценах MSRP
          </span>
        </div>

        <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
          {GAMES.map((game) => {
            const resA = evalA.perGame.find((p) => p.game.id === game.id)!.result;
            const resB = evalB.perGame.find((p) => p.game.id === game.id)!.result;
            const max = Math.max(resA.avgFps, resB.avgFps, 1);
            const delta = formatDelta(resA.avgFps, resB.avgFps);

            return (
              <div key={game.id} className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-[200px_1fr_110px] items-center gap-3 md:gap-6">
                <div>
                  <div className="text-[13.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {game.shortTitle}
                  </div>
                  <div className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                    {game.api} · {game.genre}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <span className="w-16 text-[11.5px] text-[#6E6E73] dark:text-[#98989D] shrink-0">
                      Сборка A
                    </span>
                    <div className="flex-1 h-4 rounded bg-black/[0.045] dark:bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded transition-all duration-300"
                        style={{
                          width: `${Math.max(5, Math.round((resA.avgFps / max) * 100))}%`,
                          backgroundColor: SERIES_COLORS[0],
                        }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono tabular-nums text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {resA.avgFps} FPS
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-16 text-[11.5px] text-[#6E6E73] dark:text-[#98989D] shrink-0">
                      Сборка B
                    </span>
                    <div className="flex-1 h-4 rounded bg-black/[0.045] dark:bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded transition-all duration-300"
                        style={{
                          width: `${Math.max(5, Math.round((resB.avgFps / max) * 100))}%`,
                          backgroundColor: SERIES_COLORS[1],
                        }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono tabular-nums text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {resB.avgFps} FPS
                    </span>
                  </div>
                </div>

                <div className="md:text-right font-mono tabular-nums text-[12.5px]">
                  <span
                    className={
                      delta.diff > 0
                        ? 'font-semibold text-[#0071E3] dark:text-[#409CFF]'
                        : delta.diff < 0
                        ? 'font-semibold text-[#34C759]'
                        : 'text-[#6E6E73] dark:text-[#98989D]'
                    }
                  >
                    {delta.diff === 0 ? 'Паритет' : `A: ${delta.text}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
