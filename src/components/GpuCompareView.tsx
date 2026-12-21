import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import {
  ComparisonPreset,
  CPUS,
  GAMES,
  getGpuSeries,
  GPU_SERIES_ORDER,
  GPU_SYNTHETIC_LABELS,
  GPUS,
  GpuSpec,
  GraphicsPreset,
  Resolution,
  SERIES_COLORS,
  TEST_BENCHES,
  UpscalerMode,
} from '../data/benchmarks';
import {
  computeAverageResults,
  formatDelta,
  formatNumber,
  PRESET_LABELS,
  RESOLUTION_LABELS,
  UPSCALER_LABELS,
} from '../utils/calc';
import { HardwarePicker } from './HardwarePicker';
import { SegmentedControl } from './SegmentedControl';

type GpuSubTab = 'games' | 'synthetics' | 'charts' | 'specs';
type GpuMetric = 'avg' | 'low1' | 'pct' | 'eff';

interface GpuCompareViewProps {
  selectedIds: string[];
  baselineId: string;
  onChangeSelected: (ids: string[]) => void;
  onChangeBaseline: (id: string) => void;
  resolution: Resolution;
  onChangeResolution: (r: Resolution) => void;
  preset: GraphicsPreset;
  onChangePreset: (p: GraphicsPreset) => void;
  presets: ComparisonPreset[];
  onApplyPreset: (preset: ComparisonPreset) => void;
  onSavePreset: () => void;
  onOpenBench: () => void;
  theme: 'light' | 'dark';
}

const REFERENCE_CPU = CPUS.find((c) => c.id === 'ryzen-7-9800x3d')!;
const GPU_HERO_IMAGE = '/src/assets/images/gpu_studio_render_1797875888860.jpg';

export function GpuCompareView({
  selectedIds,
  baselineId,
  onChangeSelected,
  onChangeBaseline,
  resolution,
  onChangeResolution,
  preset,
  onChangePreset,
  presets,
  onApplyPreset,
  onSavePreset,
  onOpenBench,
  theme,
}: GpuCompareViewProps) {
  const [subTab, setSubTab] = useState<GpuSubTab>('games');
  const [metric, setMetric] = useState<GpuMetric>('avg');
  const [upscaler, setUpscaler] = useState<UpscalerMode>('native');
  const [expandedGameId, setExpandedGameId] = useState<string | null>(GAMES[0].id);
  const [imgFailed, setImgFailed] = useState(false);

  const selectedGpus = useMemo(
    () =>
      selectedIds
        .map((id) => GPUS.find((g) => g.id === id))
        .filter((g): g is GpuSpec => Boolean(g)),
    [selectedIds]
  );

  const pickerItems = useMemo(() => {
    const sorted = [...GPUS].sort((a, b) => {
      const sa = GPU_SERIES_ORDER.indexOf(getGpuSeries(a));
      const sb = GPU_SERIES_ORDER.indexOf(getGpuSeries(b));
      if (sa !== sb) return sa - sb;
      return b.rasterIndex1440 - a.rasterIndex1440;
    });
    return sorted.map((g) => ({
      id: g.id,
      name: g.name,
      shortName: g.shortName,
      subtitle: `${g.vramGb} ГБ ${g.vramType}`,
      vendor: g.vendor,
      group: getGpuSeries(g),
    }));
  }, []);

  // Compute results for each selected GPU
  const gpuSummaries = useMemo(() => {
    return selectedGpus.map((gpu, index) => {
      const avg = computeAverageResults(GAMES, {
        gpu,
        cpu: REFERENCE_CPU,
        resolution,
        preset,
        upscaler,
        ramBonus: 1.03,
      });
      return {
        gpu,
        color: SERIES_COLORS[index % SERIES_COLORS.length],
        ...avg,
      };
    });
  }, [selectedGpus, resolution, preset, upscaler]);

  const baseSummary =
    gpuSummaries.find((s) => s.gpu.id === baselineId) ?? gpuSummaries[0];

  const leaderSummary = useMemo(() => {
    return [...gpuSummaries].sort((a, b) => b.avgFps - a.avgFps)[0];
  }, [gpuSummaries]);

  const effLeaderSummary = useMemo(() => {
    return [...gpuSummaries].sort((a, b) => b.fpsPer10W - a.fpsPer10W)[0];
  }, [gpuSummaries]);

  // Chart data: per-game grouped bar
  const barChartData = useMemo(() => {
    return GAMES.map((game) => {
      const row: Record<string, string | number> = { name: game.shortTitle };
      gpuSummaries.forEach((s) => {
        const gRes = s.perGame.find((item) => item.game.id === game.id)?.result;
        if (!gRes) return;
        const baseRes = baseSummary?.perGame.find((item) => item.game.id === game.id)?.result;
        if (metric === 'low1') {
          row[s.gpu.shortName] = gRes.low1Fps;
        } else if (metric === 'eff') {
          row[s.gpu.shortName] = gRes.fpsPer10W;
        } else if (metric === 'pct' && baseRes) {
          row[s.gpu.shortName] = Math.round((gRes.avgFps / Math.max(1, baseRes.avgFps)) * 100);
        } else {
          row[s.gpu.shortName] = gRes.avgFps;
        }
      });
      return row;
    });
  }, [gpuSummaries, baseSummary, metric]);

  // Resolution scaling line chart
  const scalingChartData = useMemo(() => {
    const resolutions: Resolution[] = ['1080p', '1440p', '4k'];
    return resolutions.map((res) => {
      const row: Record<string, string | number> = { resolution: RESOLUTION_LABELS[res] };
      selectedGpus.forEach((gpu) => {
        const avg = computeAverageResults(GAMES, {
          gpu,
          cpu: REFERENCE_CPU,
          resolution: res,
          preset,
          upscaler,
          ramBonus: 1.03,
        });
        row[gpu.shortName] = avg.avgFps;
      });
      return row;
    });
  }, [selectedGpus, preset, upscaler]);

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
            Игровые и синтетические тесты
          </div>
          <h1
            className="mt-2 font-display text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.08] tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]"
            style={{ textWrap: 'balance' }}
          >
            Сравнение видеокарт в реальных играх
          </h1>
          <p className="mt-3 max-w-[54ch] text-[15px] leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
            Средний FPS, 1% Low, время кадра и потребление в 10 играх. Переключайте разрешение, трассировку лучей и точку отсчёта на едином стенде Ryzen 7 9800X3D.
          </p>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-[#EBEBED] dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] min-h-[190px]">
          {!imgFailed ? (
            <img
              src={GPU_HERO_IMAGE}
              alt="Эталонная видеокарта на тестовом стенде"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center lg:h-[220px]"
            />
          ) : (
            <div className="w-full h-full min-h-[190px] flex items-center justify-center bg-gradient-to-br from-[#E5E5EA] to-[#D1D1D6] dark:from-[#2C2C2E] dark:to-[#1C1C1E] text-[#6E6E73] text-[13px]">
              Студийный стенд видеокарт
            </div>
          )}
        </div>
      </section>

      {/* Hardware picker */}
      <HardwarePicker
        items={pickerItems}
        selectedIds={selectedIds}
        baselineId={baselineId}
        onChangeSelected={onChangeSelected}
        onChangeBaseline={onChangeBaseline}
        presets={presets}
        onApplyPreset={onApplyPreset}
        onSavePreset={onSavePreset}
        entityLabel="видеокарт"
      />

      {/* Full-width 4-metric KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Лидер выборки</div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {leaderSummary?.gpu.shortName}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
            {leaderSummary?.avgFps} FPS средн. · {RESOLUTION_LABELS[resolution]}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
            Отрыв от базы ({baseSummary?.gpu.shortName})
          </div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
            {leaderSummary && baseSummary
              ? formatDelta(leaderSummary.avgFps, baseSummary.avgFps).text
              : '—'}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
            {leaderSummary && baseSummary
              ? `${leaderSummary.avgFps - baseSummary.avgFps >= 0 ? '+' : ''}${leaderSummary.avgFps - baseSummary.avgFps} FPS по 10 играм`
              : ''}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Лучшая эффективность</div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {effLeaderSummary?.gpu.shortName}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
            {effLeaderSummary?.fpsPer10W.toFixed(2)} FPS / 10 Вт
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Режим тестирования</div>
          <div className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {PRESET_LABELS[preset]}
          </div>
          <div className="mt-1 text-[12.5px] text-[#6E6E73] dark:text-[#98989D] truncate">
            {RESOLUTION_LABELS[resolution]} · {UPSCALER_LABELS[upscaler]}
          </div>
        </div>
      </section>

      {/* Filter & Controls Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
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
            ariaLabel="Качество графики"
            value={preset}
            onChange={onChangePreset}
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

        <SegmentedControl
          ariaLabel="Метрика отображения"
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'avg', label: 'Avg FPS' },
            { value: 'low1', label: '1% Low' },
            { value: 'pct', label: '% от базы' },
            { value: 'eff', label: 'FPS / 10 Вт' },
          ]}
        />
      </section>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'games', label: 'Игры (10)' },
              { id: 'synthetics', label: 'Синтетика («попугаи»)' },
              { id: 'charts', label: 'Графики и масштабирование' },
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
          <span>Стенд: Ryzen 7 9800X3D · DDR5-6000</span>
        </button>
      </div>

      {/* Sub-tab content */}
      {subTab === 'games' && (
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
          {/* Average summary header row */}
          <div className="p-4 sm:p-6 bg-[#F5F5F7]/55 dark:bg-[#2C2C2E]/45 border-b border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8">
              <div className="lg:w-[240px] shrink-0">
                <div className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Среднее по 10 играм
                </div>
                <div className="mt-0.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                  Геометрическое среднее · {RESOLUTION_LABELS[resolution]} · {PRESET_LABELS[preset]}
                </div>
              </div>

              <div className="flex-1 space-y-2.5">
                {(() => {
                  const maxVal = Math.max(
                    ...gpuSummaries.map((s) =>
                      metric === 'low1'
                        ? s.low1Fps
                        : metric === 'eff'
                        ? s.fpsPer10W
                        : s.avgFps
                    ),
                    1
                  );
                  return gpuSummaries.map((s) => {
                    const value =
                      metric === 'low1'
                        ? s.low1Fps
                        : metric === 'eff'
                        ? s.fpsPer10W
                        : s.avgFps;
                    const baseVal =
                      metric === 'low1'
                        ? baseSummary.low1Fps
                        : metric === 'eff'
                        ? baseSummary.fpsPer10W
                        : baseSummary.avgFps;
                    const widthPct = Math.max(6, Math.round((value / maxVal) * 100));
                    const delta = formatDelta(value, baseVal);

                    return (
                      <div key={s.gpu.id} className="flex items-center gap-3">
                        <div className="w-[104px] sm:w-[116px] shrink-0 text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                          {s.gpu.shortName}
                        </div>
                        <div className="flex-1 h-5 rounded-md bg-black/[0.045] dark:bg-white/[0.07] overflow-hidden">
                          <div
                            className="h-full rounded-md transition-all duration-300 apple-ease"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: s.color,
                            }}
                          />
                        </div>
                        <div className="w-[118px] sm:w-[138px] shrink-0 text-right font-mono tabular-nums text-[12.5px]">
                          <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {metric === 'pct'
                              ? `${Math.round((s.avgFps / Math.max(1, baseSummary.avgFps)) * 100)}%`
                              : metric === 'eff'
                              ? value.toFixed(2)
                              : `${value} FPS`}
                          </span>
                          <span className="ml-2 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                            {metric === 'pct' ? `${s.avgFps} FPS` : delta.text}
                          </span>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>

          {/* Individual game rows */}
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
            {GAMES.map((game) => {
              const isExpanded = expandedGameId === game.id;
              const gameEntries = gpuSummaries.map((s) => ({
                summary: s,
                res: s.perGame.find((pg) => pg.game.id === game.id)!.result,
              }));
              const baseRes =
                gameEntries.find((e) => e.summary.gpu.id === baselineId)?.res ??
                gameEntries[0].res;
              const maxVal = Math.max(
                ...gameEntries.map((e) =>
                  metric === 'low1'
                    ? e.res.low1Fps
                    : metric === 'eff'
                    ? e.res.fpsPer10W
                    : e.res.avgFps
                ),
                1
              );

              return (
                <div key={game.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedGameId(isExpanded ? null : game.id)}
                    className="w-full text-left px-4 sm:px-6 py-4 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center gap-3.5 lg:gap-8">
                      <div className="lg:w-[240px] shrink-0 flex items-center justify-between lg:block">
                        <div>
                          <div className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {game.shortTitle}
                          </div>
                          <div className="mt-0.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                            {game.api} · {game.genre} · {game.year}
                          </div>
                        </div>
                        <span className="lg:hidden text-[#8E8E93]">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </div>

                      <div className="flex-1 space-y-1.5">
                        {gameEntries.map(({ summary, res }) => {
                          const value =
                            metric === 'low1'
                              ? res.low1Fps
                              : metric === 'eff'
                              ? res.fpsPer10W
                              : res.avgFps;
                          const baseVal =
                            metric === 'low1'
                              ? baseRes.low1Fps
                              : metric === 'eff'
                              ? baseRes.fpsPer10W
                              : baseRes.avgFps;
                          const widthPct = Math.max(5, Math.round((value / maxVal) * 100));
                          const delta = formatDelta(value, baseVal);

                          return (
                            <div key={summary.gpu.id} className="flex items-center gap-3">
                              <div className="w-[104px] sm:w-[116px] shrink-0 text-[12px] text-[#6E6E73] dark:text-[#98989D] truncate">
                                {summary.gpu.shortName}
                              </div>
                              <div className="flex-1 h-4 rounded bg-black/[0.04] dark:bg-white/[0.06] overflow-hidden">
                                <div
                                  className="h-full rounded transition-all duration-300 apple-ease"
                                  style={{
                                    width: `${widthPct}%`,
                                    backgroundColor: summary.color,
                                  }}
                                />
                              </div>
                              <div className="w-[118px] sm:w-[138px] shrink-0 text-right font-mono tabular-nums text-[12px]">
                                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                                  {metric === 'pct'
                                    ? `${Math.round((res.avgFps / Math.max(1, baseRes.avgFps)) * 100)}%`
                                    : metric === 'eff'
                                    ? value.toFixed(2)
                                    : `${value}`}
                                </span>
                                <span className="ml-2 text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                                  {metric === 'pct' ? `${res.avgFps} FPS` : delta.text}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="hidden lg:flex items-center justify-end w-6 shrink-0 text-[#8E8E93]">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 sm:px-6 pb-5 pt-1 bg-[#F5F5F7]/35 dark:bg-white/[0.015] border-t border-black/[0.04] dark:border-white/[0.05]">
                      <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mb-3.5">
                        Сцена замера: {game.sceneDescription}
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[12.5px] border-collapse">
                          <thead>
                            <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                              <th className="py-2 pr-4 text-left font-medium">Видеокарта</th>
                              <th className="py-2 px-3 text-right font-medium">Avg FPS</th>
                              <th className="py-2 px-3 text-right font-medium">1% Low</th>
                              <th className="py-2 px-3 text-right font-medium">0.1% Low</th>
                              <th className="py-2 px-3 text-right font-medium">Кадр, мс</th>
                              <th className="py-2 px-3 text-right font-medium">Питание, Вт</th>
                              <th className="py-2 pl-3 text-right font-medium">FPS / 10 Вт</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05] font-mono tabular-nums">
                            {gameEntries.map(({ summary, res }) => (
                              <tr key={summary.gpu.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                                <td className="py-2.5 pr-4 font-sans font-medium text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
                                  <span
                                    className="inline-block w-2 h-2 rounded-full mr-2 align-middle"
                                    style={{ backgroundColor: summary.color }}
                                    aria-hidden="true"
                                  />
                                  {summary.gpu.name}
                                </td>
                                <td className="py-2.5 px-3 text-right font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                                  {res.avgFps}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#6E6E73] dark:text-[#AEAEB2]">
                                  {res.low1Fps}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#6E6E73] dark:text-[#AEAEB2]">
                                  {res.low01Fps}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#6E6E73] dark:text-[#AEAEB2]">
                                  {res.frameTimeMs.toFixed(1)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#6E6E73] dark:text-[#AEAEB2]">
                                  {res.gpuPowerW}
                                </td>
                                <td className="py-2.5 pl-3 text-right text-[#6E6E73] dark:text-[#AEAEB2]">
                                  {res.fpsPer10W.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'synthetics' && (
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {GPU_SYNTHETIC_LABELS.map((bench) => {
            const maxScore = Math.max(
              ...gpuSummaries.map((s) => s.gpu.synthetics[bench.key]),
              1
            );
            const baseScore = baseSummary.gpu.synthetics[bench.key];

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
                    {gpuSummaries.map((s) => {
                      const score = s.gpu.synthetics[bench.key];
                      const widthPct = Math.max(6, Math.round((score / maxScore) * 100));
                      const delta = formatDelta(score, baseScore);

                      return (
                        <div key={s.gpu.id} className="flex items-center gap-3">
                          <div className="w-[104px] sm:w-[116px] shrink-0 text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                            {s.gpu.shortName}
                          </div>
                          <div className="flex-1 h-5 rounded-md bg-black/[0.045] dark:bg-white/[0.07] overflow-hidden">
                            <div
                              className="h-full rounded-md transition-all duration-300 apple-ease"
                              style={{
                                width: `${widthPct}%`,
                                backgroundColor: s.color,
                              }}
                            />
                          </div>
                          <div className="w-[132px] sm:w-[148px] shrink-0 text-right font-mono tabular-nums text-[12.5px]">
                            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {formatNumber(score)}
                            </span>
                            <span className="ml-2 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                              {delta.text}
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
      )}

      {subTab === 'charts' && (
        <div className="grid grid-cols-1 gap-6">
          <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
            <div className="mb-4">
              <h3 className="font-display text-[16px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Сравнение по играм — {RESOLUTION_LABELS[resolution]} · {PRESET_LABELS[preset]}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                {metric === 'avg'
                  ? 'Среднее количество кадров в секунду (выше — лучше)'
                  : metric === 'low1'
                  ? '1% Low FPS — плавность редких просадок (выше — лучше)'
                  : metric === 'pct'
                  ? `Относительная производительность, где ${baseSummary.gpu.shortName} = 100%`
                  : 'Кадров в секунду на каждые 10 Вт энергопотребления'}
              </p>
            </div>
            <div className="h-[360px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData} margin={{ top: 8, right: 12, left: -12, bottom: 28 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: axisColor, fontSize: 11.5 }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    angle={-22}
                    textAnchor="end"
                    height={54}
                  />
                  <YAxis tick={{ fill: axisColor, fontSize: 11.5 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  {gpuSummaries.map((s) => (
                    <Bar
                      key={s.gpu.id}
                      dataKey={s.gpu.shortName}
                      fill={s.color}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
            <div className="mb-4">
              <h3 className="font-display text-[16px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Масштабирование от разрешения (средний FPS)
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                Как меняется средний FPS при переходе от 1080p к 1440p и 4K ({PRESET_LABELS[preset]}, {UPSCALER_LABELS[upscaler]})
              </p>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scalingChartData} margin={{ top: 10, right: 20, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="resolution" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11.5 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {gpuSummaries.map((s) => (
                    <Line
                      key={s.gpu.id}
                      type="monotone"
                      dataKey={s.gpu.shortName}
                      stroke={s.color}
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: s.color }}
                      activeDot={{ r: 6 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {subTab === 'specs' && (
        <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/[0.08]">
                <th className="py-4 px-5 text-left font-medium text-[#6E6E73] dark:text-[#98989D] w-[200px]">
                  Характеристика
                </th>
                {gpuSummaries.map((s) => (
                  <th key={s.gpu.id} className="py-4 px-4 text-right font-display font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-2 align-middle"
                      style={{ backgroundColor: s.color }}
                      aria-hidden="true"
                    />
                    {s.gpu.shortName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] tabular-nums">
              {[
                { label: 'Архитектура', get: (g: GpuSpec) => g.architecture },
                { label: 'Год выпуска', get: (g: GpuSpec) => String(g.year) },
                { label: 'Видеопамять', get: (g: GpuSpec) => `${g.vramGb} ГБ ${g.vramType}` },
                { label: 'Шина памяти', get: (g: GpuSpec) => `${g.busWidthBit} бит` },
                { label: 'Вычислительные блоки', get: (g: GpuSpec) => g.coresLabel },
                { label: 'Частота Boost', get: (g: GpuSpec) => `${g.boostClockMhz} МГц` },
                { label: 'Техпроцесс', get: (g: GpuSpec) => g.processNm },
                { label: 'Энергопотребление (TDP)', get: (g: GpuSpec) => `${g.tdpW} Вт` },
                { label: 'Рекомендованная цена', get: (g: GpuSpec) => `$${g.msrpUsd}` },
                { label: 'Класс', get: (g: GpuSpec) => g.tier },
              ].map((row) => (
                <tr key={row.label} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                  <td className="py-3.5 px-5 text-[#6E6E73] dark:text-[#98989D]">{row.label}</td>
                  {gpuSummaries.map((s) => (
                    <td key={s.gpu.id} className="py-3.5 px-4 text-right font-medium text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
                      {row.get(s.gpu)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Compact Inline Test Bench Summary */}
      <section className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {TEST_BENCHES.gpu.title}
            </h2>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
              {TEST_BENCHES.gpu.subtitle}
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
          {TEST_BENCHES.gpu.components.slice(0, 4).map((c) => (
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
