import { useMemo, useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  ComparisonPreset,
  CPU_SYNTHETIC_LABELS,
  CPUS,
  CpuSpec,
  GAMES,
  getGpuSeries,
  GPU_SERIES_ORDER,
  GPUS,
  GraphicsPreset,
  Resolution,
  SERIES_COLORS,
  TEST_BENCHES,
} from '../data/benchmarks';
import {
  computeAverageResults,
  formatDelta,
  formatNumber,
  PRESET_LABELS,
  RESOLUTION_LABELS,
} from '../utils/calc';
import { HardwarePicker } from './HardwarePicker';
import { SegmentedControl } from './SegmentedControl';

type CpuSubTab = 'gaming' | 'synthetics' | 'specs';
type CpuGamingMetric = 'avg' | 'low1' | 'pct';

interface CpuCompareViewProps {
  selectedIds: string[];
  baselineId: string;
  onChangeSelected: (ids: string[]) => void;
  onChangeBaseline: (id: string) => void;
  pairedGpuId: string;
  onChangePairedGpu: (gpuId: string) => void;
  resolution: Resolution;
  onChangeResolution: (r: Resolution) => void;
  presets: ComparisonPreset[];
  onApplyPreset: (preset: ComparisonPreset) => void;
  onSavePreset: () => void;
  onOpenBench: () => void;
  theme: 'light' | 'dark';
}

const CPU_HERO_IMAGE = '/src/assets/images/cpu_studio_render_1797875858574.jpg';

export function CpuCompareView({
  selectedIds,
  baselineId,
  onChangeSelected,
  onChangeBaseline,
  pairedGpuId,
  onChangePairedGpu,
  resolution,
  onChangeResolution,
  presets,
  onApplyPreset,
  onSavePreset,
  onOpenBench,
  theme,
}: CpuCompareViewProps) {
  const [subTab, setSubTab] = useState<CpuSubTab>('gaming');
  const [preset, setPreset] = useState<GraphicsPreset>('ultra');
  const [gamingMetric, setGamingMetric] = useState<CpuGamingMetric>('avg');
  const [synthMode, setSynthMode] = useState<'score' | 'pct'>('score');
  const [imgFailed, setImgFailed] = useState(false);

  const selectedCpus = useMemo(
    () =>
      selectedIds
        .map((id) => CPUS.find((c) => c.id === id))
        .filter((c): c is CpuSpec => Boolean(c)),
    [selectedIds]
  );

  const pairedGpu = useMemo(
    () => GPUS.find((g) => g.id === pairedGpuId) ?? GPUS[0],
    [pairedGpuId]
  );

  const pickerItems = useMemo(
    () =>
      CPUS.map((c) => ({
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        subtitle: `${c.pCoresLabel} · ${c.l3CacheMb} МБ L3`,
        vendor: c.vendor,
      })),
    []
  );

  const cpuSummaries = useMemo(() => {
    return selectedCpus.map((cpu, idx) => {
      const avg = computeAverageResults(GAMES, {
        gpu: pairedGpu,
        cpu,
        resolution,
        preset,
        upscaler: 'native',
        ramBonus: 1.03,
      });
      return {
        cpu,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        ...avg,
      };
    });
  }, [selectedCpus, pairedGpu, resolution, preset]);

  const baseSummary =
    cpuSummaries.find((s) => s.cpu.id === baselineId) ?? cpuSummaries[0];

  const gameLeader = useMemo(
    () => [...cpuSummaries].sort((a, b) => b.avgFps - a.avgFps)[0],
    [cpuSummaries]
  );

  const multiLeader = useMemo(
    () =>
      [...cpuSummaries].sort(
        (a, b) => b.cpu.synthetics.cinebench2024Multi - a.cpu.synthetics.cinebench2024Multi
      )[0],
    [cpuSummaries]
  );

  const singleLeader = useMemo(
    () =>
      [...cpuSummaries].sort(
        (a, b) => b.cpu.synthetics.cinebench2024Single - a.cpu.synthetics.cinebench2024Single
      )[0],
    [cpuSummaries]
  );

  const syntheticChartData = useMemo(() => {
    return CPU_SYNTHETIC_LABELS.map((b) => {
      const row: Record<string, string | number> = {
        name: b.label.replace('Cinebench 2024 ', 'CB24 ').replace('Geekbench 6 ', 'GB6 ').replace('3DMark CPU Profile (Max)', '3DMark CPU').replace('7-Zip (Сжатие)', '7-Zip'),
      };
      const baseVal = baseSummary.cpu.synthetics[b.key];
      cpuSummaries.forEach((s) => {
        row[s.cpu.shortName] = Math.round((s.cpu.synthetics[b.key] / Math.max(1, baseVal)) * 100);
      });
      return row;
    });
  }, [cpuSummaries, baseSummary]);

  const gridStroke = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const axisColor = theme === 'dark' ? '#98989D' : '#6E6E73';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#2C2C2E' : '#FFFFFF',
    border: theme === 'dark' ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(0,0,0,0.08)',
    borderRadius: '12px',
    color: theme === 'dark' ? '#F5F5F7' : '#1D1D1F',
    fontSize: '12.5px',
    boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
  };

  return (
    <div className="space-y-6">
      {/* Compact Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center py-2">
          <div className="text-[13px] font-medium text-[#0071E3] dark:text-[#409CFF]">
            Игры с одной видеокартой и синтетика
          </div>
          <h1
            className="mt-2 font-display text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.08] tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]"
            style={{ textWrap: 'balance' }}
          >
            Сравнение процессоров в играх и «попугаях»
          </h1>
          <p className="mt-3 max-w-[54ch] text-[15px] leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
            Выберите общую видеокарту и разрешение, чтобы увидеть реальный упор в CPU или GPU, либо переключитесь на Cinebench 2024, Geekbench 6 и 3DMark.
          </p>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-[#EBEBED] dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] min-h-[190px]">
          {!imgFailed ? (
            <img
              src={CPU_HERO_IMAGE}
              alt="Десктопный процессор на тестовом стенде"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center lg:h-[220px]"
            />
          ) : (
            <div className="w-full h-full min-h-[190px] flex items-center justify-center bg-gradient-to-br from-[#E5E5EA] to-[#D1D1D6] dark:from-[#2C2C2E] dark:to-[#1C1C1E] text-[#6E6E73] text-[13px]">
              Студийный стенд процессоров
            </div>
          )}
        </div>
      </section>

      {/* Hardware Picker */}
      <HardwarePicker
        items={pickerItems}
        selectedIds={selectedIds}
        baselineId={baselineId}
        onChangeSelected={onChangeSelected}
        onChangeBaseline={onChangeBaseline}
        presets={presets}
        onApplyPreset={onApplyPreset}
        onSavePreset={onSavePreset}
        entityLabel="процессоров"
      />

      {/* 4-metric KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Лидер в играх</div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {gameLeader?.cpu.shortName}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
            {gameLeader?.avgFps} FPS · с {pairedGpu.shortName}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Cinebench 2024 Single</div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {singleLeader?.cpu.shortName}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
            {singleLeader?.cpu.synthetics.cinebench2024Single} баллов
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Cinebench 2024 Multi</div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {multiLeader?.cpu.shortName}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
            {formatNumber(multiLeader?.cpu.synthetics.cinebench2024Multi ?? 0)} баллов
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
            Средний упор в CPU
          </div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
            {baseSummary?.avgCpuBoundPct}%
          </div>
          <div className="mt-1 text-[12.5px] text-[#6E6E73] dark:text-[#98989D] truncate">
            {RESOLUTION_LABELS[resolution]} · база {baseSummary?.cpu.shortName}
          </div>
        </div>
      </section>

      {/* Sub-navigation & controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'gaming', label: 'Игры с одной видеокартой' },
              { id: 'synthetics', label: 'Синтетика («попугаи»)' },
              { id: 'specs', label: 'Характеристики' },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`relative pb-3 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                }`}
              >
                {t.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0071E3] dark:bg-[#0A84FF] rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenBench}
          className="inline-flex items-center gap-1.5 pb-3 text-[12.5px] font-medium text-[#6E6E73] dark:text-[#98989D] hover:text-[#0071E3] dark:hover:text-[#409CFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Info className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Методика замеров CPU</span>
        </button>
      </div>

      {/* Mode: Gaming with single GPU */}
      {subTab === 'gaming' && (
        <div className="space-y-5">
          {/* Paired GPU selector + resolution controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Paired GPU Dropdown */}
              <div className="relative inline-flex items-center rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] px-3.5 py-2">
                <span className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mr-2 whitespace-nowrap">
                  Видеокарта:
                </span>
                <select
                  aria-label="Общая видеокарта для сравнения процессоров"
                  value={pairedGpuId}
                  onChange={(e) => onChangePairedGpu(e.target.value)}
                  className="appearance-none bg-transparent pr-6 text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none cursor-pointer"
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
                            {g.shortName} ({g.vramGb} ГБ)
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8E8E93]"
                  aria-hidden="true"
                />
              </div>

              <SegmentedControl
                ariaLabel="Разрешение"
                value={resolution}
                onChange={onChangeResolution}
                options={[
                  { value: '1080p', label: '1080p' },
                  { value: '1440p', label: '1440p' },
                  { value: '4k', label: '4K' },
                ]}
              />

              <SegmentedControl
                ariaLabel="Пресет графики"
                value={preset}
                onChange={setPreset}
                options={[
                  { value: 'medium', label: 'Средние' },
                  { value: 'high', label: 'Высокие' },
                  { value: 'ultra', label: 'Ультра' },
                ]}
              />
            </div>

            <SegmentedControl
              ariaLabel="Метрика"
              value={gamingMetric}
              onChange={setGamingMetric}
              options={[
                { value: 'avg', label: 'Avg FPS' },
                { value: 'low1', label: '1% Low' },
                { value: 'pct', label: '% от базы' },
              ]}
            />
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
            {/* Geometric average row */}
            <div className="p-4 sm:p-6 bg-[#F5F5F7]/55 dark:bg-[#2C2C2E]/45 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8">
                <div className="lg:w-[250px] shrink-0">
                  <div className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Среднее с {pairedGpu.shortName}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                    {RESOLUTION_LABELS[resolution]} · {PRESET_LABELS[preset]} · 10 игр
                  </div>
                </div>

                <div className="flex-1 space-y-2.5">
                  {(() => {
                    const maxVal = Math.max(
                      ...cpuSummaries.map((s) =>
                        gamingMetric === 'low1' ? s.low1Fps : s.avgFps
                      ),
                      1
                    );
                    return cpuSummaries.map((s) => {
                      const val = gamingMetric === 'low1' ? s.low1Fps : s.avgFps;
                      const baseVal =
                        gamingMetric === 'low1' ? baseSummary.low1Fps : baseSummary.avgFps;
                      const widthPct = Math.max(6, Math.round((val / maxVal) * 100));
                      const delta = formatDelta(val, baseVal);

                      return (
                        <div key={s.cpu.id} className="flex items-center gap-3">
                          <div className="w-[104px] sm:w-[116px] shrink-0 text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                            {s.cpu.shortName}
                          </div>
                          <div className="flex-1 h-5 rounded-md bg-black/[0.045] dark:bg-white/[0.07] overflow-hidden">
                            <div
                              className="h-full rounded-md transition-all duration-300 apple-ease"
                              style={{ width: `${widthPct}%`, backgroundColor: s.color }}
                            />
                          </div>
                          <div className="w-[126px] sm:w-[146px] shrink-0 text-right font-mono tabular-nums text-[12.5px]">
                            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {gamingMetric === 'pct'
                                ? `${Math.round((s.avgFps / Math.max(1, baseSummary.avgFps)) * 100)}%`
                                : `${val} FPS`}
                            </span>
                            <span className="ml-2 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                              {gamingMetric === 'pct' ? `${s.avgFps} FPS` : delta.text}
                            </span>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>

            {/* Per-game breakdown with bottleneck label */}
            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
              {GAMES.map((game) => {
                const entries = cpuSummaries.map((s) => ({
                  summary: s,
                  res: s.perGame.find((pg) => pg.game.id === game.id)!.result,
                }));
                const baseRes =
                  entries.find((e) => e.summary.cpu.id === baselineId)?.res ?? entries[0].res;
                const maxVal = Math.max(
                  ...entries.map((e) =>
                    gamingMetric === 'low1' ? e.res.low1Fps : e.res.avgFps
                  ),
                  1
                );

                return (
                  <div key={game.id} className="px-4 sm:px-6 py-4">
                    <div className="flex flex-col lg:flex-row lg:items-center gap-3.5 lg:gap-8">
                      <div className="lg:w-[250px] shrink-0">
                        <div className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {game.shortTitle}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                          {baseRes.limiter === 'CPU'
                            ? `Упор в CPU (${baseRes.cpuBoundPct}%)`
                            : baseRes.limiter === 'GPU'
                            ? `Упор в GPU (${100 - baseRes.cpuBoundPct}%)`
                            : `Баланс CPU/GPU (${baseRes.cpuBoundPct}% CPU)`}
                        </div>
                      </div>

                      <div className="flex-1 space-y-1.5">
                        {entries.map(({ summary, res }) => {
                          const val = gamingMetric === 'low1' ? res.low1Fps : res.avgFps;
                          const baseVal =
                            gamingMetric === 'low1' ? baseRes.low1Fps : baseRes.avgFps;
                          const widthPct = Math.max(6, Math.round((val / maxVal) * 100));
                          const delta = formatDelta(val, baseVal);

                          return (
                            <div key={summary.cpu.id} className="flex items-center gap-3">
                              <div className="w-[104px] sm:w-[116px] shrink-0 text-[12px] text-[#6E6E73] dark:text-[#98989D] truncate">
                                {summary.cpu.shortName}
                              </div>
                              <div className="flex-1 h-4 rounded bg-black/[0.04] dark:bg-white/[0.06] overflow-hidden">
                                <div
                                  className="h-full rounded transition-all duration-300 apple-ease"
                                  style={{ width: `${widthPct}%`, backgroundColor: summary.color }}
                                />
                              </div>
                              <div className="w-[126px] sm:w-[146px] shrink-0 text-right font-mono tabular-nums text-[12px]">
                                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                                  {gamingMetric === 'pct'
                                    ? `${Math.round((res.avgFps / Math.max(1, baseRes.avgFps)) * 100)}%`
                                    : `${val}`}
                                </span>
                                <span className="ml-2 text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                                  {gamingMetric === 'pct' ? `${res.avgFps} FPS` : delta.text}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mode: Synthetic benchmarks ("попугаи") */}
      {subTab === 'synthetics' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D]">
              Абсолютные баллы («попугаи») и относительная скорость против {baseSummary.cpu.shortName}
            </p>
            <SegmentedControl
              ariaLabel="Формат оценки"
              value={synthMode}
              onChange={setSynthMode}
              options={[
                { value: 'score', label: 'Баллы' },
                { value: 'pct', label: '% от базы' },
              ]}
            />
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
            <h3 className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
              Сводный профиль синтетики (% относительно {baseSummary.cpu.shortName})
            </h3>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mb-4">
              Показатель 100% соответствует выбранному базовому процессору
            </p>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={syntheticChartData} margin={{ top: 8, right: 12, left: -12, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11.5 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11.5 }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => `${value ?? 0}%`} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {cpuSummaries.map((s) => (
                    <Bar
                      key={s.cpu.id}
                      dataKey={s.cpu.shortName}
                      fill={s.color}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={26}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {CPU_SYNTHETIC_LABELS.map((bench) => {
              const maxScore = Math.max(
                ...cpuSummaries.map((s) => s.cpu.synthetics[bench.key]),
                1
              );
              const baseScore = baseSummary.cpu.synthetics[bench.key];

              return (
                <div key={bench.key} className="p-5 sm:p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8">
                    <div className="lg:w-[250px] shrink-0">
                      <div className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {bench.label}
                      </div>
                      <div className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                        {bench.description} · {bench.unit}
                      </div>
                    </div>

                    <div className="flex-1 space-y-2.5">
                      {cpuSummaries.map((s) => {
                        const score = s.cpu.synthetics[bench.key];
                        const widthPct = Math.max(6, Math.round((score / maxScore) * 100));
                        const delta = formatDelta(score, baseScore);

                        return (
                          <div key={s.cpu.id} className="flex items-center gap-3">
                            <div className="w-[104px] sm:w-[116px] shrink-0 text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                              {s.cpu.shortName}
                            </div>
                            <div className="flex-1 h-5 rounded-md bg-black/[0.045] dark:bg-white/[0.07] overflow-hidden">
                              <div
                                className="h-full rounded-md transition-all duration-300 apple-ease"
                                style={{ width: `${widthPct}%`, backgroundColor: s.color }}
                              />
                            </div>
                            <div className="w-[136px] sm:w-[156px] shrink-0 text-right font-mono tabular-nums text-[12.5px]">
                              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                                {synthMode === 'pct'
                                  ? `${Math.round((score / Math.max(1, baseScore)) * 100)}%`
                                  : formatNumber(score)}
                              </span>
                              <span className="ml-2 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                                {synthMode === 'pct' ? formatNumber(score) : delta.text}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mode: CPU specs table */}
      {subTab === 'specs' && (
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/[0.08]">
                <th className="py-4 px-5 text-left font-medium text-[#6E6E73] dark:text-[#98989D] w-[200px]">
                  Характеристика
                </th>
                {cpuSummaries.map((s) => (
                  <th
                    key={s.cpu.id}
                    className="py-4 px-4 text-right font-display font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap"
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-2 align-middle"
                      style={{ backgroundColor: s.color }}
                      aria-hidden="true"
                    />
                    {s.cpu.shortName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] tabular-nums">
              {[
                { label: 'Архитектура', get: (c: CpuSpec) => c.architecture },
                { label: 'Год выпуска', get: (c: CpuSpec) => String(c.year) },
                { label: 'Конфигурация ядер', get: (c: CpuSpec) => c.pCoresLabel },
                { label: 'Базовая частота', get: (c: CpuSpec) => `${c.baseClockGhz.toFixed(1)} ГГц` },
                { label: 'Частота Boost', get: (c: CpuSpec) => `${c.boostClockGhz.toFixed(1)} ГГц` },
                { label: 'Кэш L3', get: (c: CpuSpec) => `${c.l3CacheMb} МБ` },
                { label: 'Сокет', get: (c: CpuSpec) => c.socket },
                { label: 'Память', get: (c: CpuSpec) => c.memorySupport },
                { label: 'Энергопотребление в играх', get: (c: CpuSpec) => `${c.gamePowerW} Вт` },
                { label: 'TDP (паспортный)', get: (c: CpuSpec) => `${c.tdpW} Вт` },
                { label: 'Рекомендованная цена', get: (c: CpuSpec) => `$${c.msrpUsd}` },
              ].map((row) => (
                <tr key={row.label} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                  <td className="py-3.5 px-5 text-[#6E6E73] dark:text-[#98989D]">{row.label}</td>
                  {cpuSummaries.map((s) => (
                    <td
                      key={s.cpu.id}
                      className="py-3.5 px-4 text-right font-medium text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap"
                    >
                      {row.get(s.cpu)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inline CPU test bench preview */}
      <section className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {TEST_BENCHES.cpu.title}
            </h2>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
              {TEST_BENCHES.cpu.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenBench}
            className="text-[13px] font-medium text-[#0071E3] dark:text-[#409CFF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Все параметры и методика
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4">
          {TEST_BENCHES.cpu.components.slice(0, 4).map((c) => (
            <div key={c.label}>
              <dt className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">{c.label}</dt>
              <dd className="mt-1 text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                {c.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
