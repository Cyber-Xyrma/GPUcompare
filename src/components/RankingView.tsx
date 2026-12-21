import { useMemo, useState } from 'react';
import { Search, Plus, Check, ArrowUpDown, ChevronDown } from 'lucide-react';
import {
  CPUS,
  GAMES,
  getGpuSeries,
  GPU_SERIES_ORDER,
  GPUS,
  GpuSeries,
  Resolution,
  Vendor,
} from '../data/benchmarks';
import { computeAverageResults, formatNumber } from '../utils/calc';
import { SegmentedControl } from './SegmentedControl';

interface RankingViewProps {
  selectedGpuIds: string[];
  selectedCpuIds: string[];
  onToggleGpuCompare: (id: string) => void;
  onToggleCpuCompare: (id: string) => void;
}

const REF_CPU = CPUS.find((c) => c.id === 'ryzen-7-9800x3d')!;
const REF_GPU = GPUS.find((g) => g.id === 'rtx-5090')!;

export function RankingView({
  selectedGpuIds,
  selectedCpuIds,
  onToggleGpuCompare,
  onToggleCpuCompare,
}: RankingViewProps) {
  const [catalogType, setCatalogType] = useState<'gpu' | 'cpu'>('gpu');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | Vendor>('ALL');
  const [seriesFilter, setSeriesFilter] = useState<'ALL' | GpuSeries>('ALL');
  const [resolution, setResolution] = useState<Resolution>('1440p');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'perf' | 'synth' | 'price' | 'power'>('perf');
  const [sortDesc, setSortDesc] = useState(true);
  const [gpuRefId, setGpuRefId] = useState('rtx-4070-super');
  const [cpuRefId, setCpuRefId] = useState('ryzen-7-7800x3d');

  const gpuRows = useMemo(() => {
    return GPUS.map((gpu) => {
      const avg = computeAverageResults(GAMES, {
        gpu,
        cpu: REF_CPU,
        resolution,
        preset: 'ultra',
        upscaler: 'native',
        ramBonus: 1.03,
      });
      return {
        gpu,
        avgFps: avg.avgFps,
        low1Fps: avg.low1Fps,
        synth: gpu.synthetics.timeSpyGraphics,
        price: gpu.msrpUsd,
        power: gpu.tdpW,
      };
    });
  }, [resolution]);

  const cpuRows = useMemo(() => {
    return CPUS.map((cpu) => {
      const avg = computeAverageResults(GAMES, {
        gpu: REF_GPU,
        cpu,
        resolution: '1080p',
        preset: 'ultra',
        upscaler: 'native',
        ramBonus: 1.03,
      });
      return {
        cpu,
        avgFps: avg.avgFps,
        low1Fps: avg.low1Fps,
        synth: cpu.synthetics.cinebench2024Multi,
        single: cpu.synthetics.cinebench2024Single,
        price: cpu.msrpUsd,
        power: cpu.gamePowerW,
      };
    });
  }, []);

  const gpuBaseFps = gpuRows.find((r) => r.gpu.id === gpuRefId)?.avgFps ?? 1;
  const cpuBaseFps = cpuRows.find((r) => r.cpu.id === cpuRefId)?.avgFps ?? 1;

  const filteredGpus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gpuRows
      .filter((r) => (vendorFilter === 'ALL' ? true : r.gpu.vendor === vendorFilter))
      .filter((r) => (seriesFilter === 'ALL' ? true : getGpuSeries(r.gpu) === seriesFilter))
      .filter((r) =>
        q
          ? r.gpu.name.toLowerCase().includes(q) ||
            r.gpu.architecture.toLowerCase().includes(q) ||
            getGpuSeries(r.gpu).toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        const va = sortBy === 'perf' ? a.avgFps : sortBy === 'synth' ? a.synth : sortBy === 'price' ? a.price : a.power;
        const vb = sortBy === 'perf' ? b.avgFps : sortBy === 'synth' ? b.synth : sortBy === 'price' ? b.price : b.power;
        return sortDesc ? vb - va : va - vb;
      });
  }, [gpuRows, vendorFilter, seriesFilter, search, sortBy, sortDesc]);

  const filteredCpus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cpuRows
      .filter((r) => (vendorFilter === 'ALL' ? true : r.cpu.vendor === vendorFilter))
      .filter((r) =>
        q
          ? r.cpu.name.toLowerCase().includes(q) ||
            r.cpu.architecture.toLowerCase().includes(q) ||
            r.cpu.socket.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        const va = sortBy === 'perf' ? a.avgFps : sortBy === 'synth' ? a.synth : sortBy === 'price' ? a.price : a.power;
        const vb = sortBy === 'perf' ? b.avgFps : sortBy === 'synth' ? b.synth : sortBy === 'price' ? b.price : b.power;
        return sortDesc ? vb - va : va - vb;
      });
  }, [cpuRows, vendorFilter, search, sortBy, sortDesc]);

  const handleSort = (key: typeof sortBy) => {
    if (sortBy === key) {
      setSortDesc(!sortDesc);
    } else {
      setSortBy(key);
      setSortDesc(key === 'perf' || key === 'synth');
    }
  };

  const maxGpuFps = Math.max(...gpuRows.map((r) => r.avgFps), 1);
  const maxCpuFps = Math.max(...cpuRows.map((r) => r.avgFps), 1);

  return (
    <div className="space-y-6">
      <section className="max-w-2xl py-2">
        <div className="text-[13px] font-medium text-[#0071E3] dark:text-[#409CFF]">
          Сводный каталог
        </div>
        <h1
          className="mt-2 font-display text-[clamp(2rem,3.6vw,2.75rem)] font-bold leading-[1.08] tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]"
          style={{ textWrap: 'balance' }}
        >
          Рейтинг производительности
        </h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
          Единый индекс по играм и синтетике. Выберите любую модель как точку отсчёта 100% или добавьте её в сравнение.
        </p>
      </section>

      {/* Filter Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            ariaLabel="Категория"
            value={catalogType}
            onChange={(v) => {
              setCatalogType(v);
              setVendorFilter('ALL');
            }}
            options={[
              { value: 'gpu', label: `Видеокарты (${GPUS.length})` },
              { value: 'cpu', label: `Процессоры (${CPUS.length})` },
            ]}
          />

          <SegmentedControl
            ariaLabel="Производитель"
            value={vendorFilter}
            onChange={(v) => {
              setVendorFilter(v);
              setSeriesFilter('ALL');
            }}
            options={
              catalogType === 'gpu'
                ? [
                    { value: 'ALL', label: 'Все' },
                    { value: 'NVIDIA', label: 'NVIDIA' },
                    { value: 'AMD', label: 'AMD' },
                  ]
                : [
                    { value: 'ALL', label: 'Все' },
                    { value: 'AMD', label: 'AMD' },
                    { value: 'Intel', label: 'Intel' },
                  ]
            }
          />

          {catalogType === 'gpu' && (
            <div className="relative inline-flex items-center rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] px-3 py-1.5">
              <select
                aria-label="Серия видеокарт"
                value={seriesFilter}
                onChange={(e) => setSeriesFilter(e.target.value as 'ALL' | GpuSeries)}
                className="appearance-none bg-transparent pr-5 text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-white dark:bg-[#1C1C1E]">Все серии</option>
                {GPU_SERIES_ORDER.filter((s) =>
                  vendorFilter === 'ALL'
                    ? true
                    : vendorFilter === 'NVIDIA'
                    ? s.startsWith('RTX')
                    : s.startsWith('RX')
                ).map((s) => (
                  <option key={s} value={s} className="bg-white dark:bg-[#1C1C1E]">
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8E8E93]" />
            </div>
          )}

          {catalogType === 'gpu' && (
            <SegmentedControl
              ariaLabel="Разрешение рейтинга"
              value={resolution}
              onChange={setResolution}
              options={[
                { value: '1080p', label: '1080p' },
                { value: '1440p', label: '1440p' },
                { value: '4k', label: '4K' },
              ]}
            />
          )}
        </div>

        <div className="relative w-full sm:w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E8E93]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск модели или архитектуры"
            className="w-full rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] pl-9 pr-3.5 py-2 text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
          />
        </div>
      </section>

      {/* Ranking Table */}
      <section className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] overflow-x-auto">
        {catalogType === 'gpu' ? (
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                <th className="py-3.5 px-5 text-left font-medium w-10">#</th>
                <th className="py-3.5 px-3 text-left font-medium">Модель</th>
                <th className="py-3.5 px-3 text-left font-medium min-w-[200px]">
                  <button
                    type="button"
                    onClick={() => handleSort('perf')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>Игровой индекс ({resolution})</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-3 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('synth')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>Time Spy</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-3 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('power')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>TDP</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-3 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>MSRP</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-5 text-right font-medium whitespace-nowrap">Сравнение</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] tabular-nums">
              {filteredGpus.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6E6E73] dark:text-[#98989D]">
                    По вашему запросу видеокарты не найдены.
                  </td>
                </tr>
              ) : (
                filteredGpus.map((row, idx) => {
                  const pct = Math.round((row.avgFps / gpuBaseFps) * 100);
                  const barW = Math.max(6, Math.round((row.avgFps / maxGpuFps) * 100));
                  const isBase = row.gpu.id === gpuRefId;
                  const inCompare = selectedGpuIds.includes(row.gpu.id);

                  return (
                    <tr
                      key={row.gpu.id}
                      className="hover:bg-black/[0.015] dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono text-[12px] text-[#8E8E93]">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
                          {row.gpu.name}
                        </div>
                        <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                          {row.gpu.architecture} · {row.gpu.vramGb} ГБ {row.gpu.vramType} · {row.gpu.year}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${barW}%`,
                                backgroundColor: isBase ? '#0071E3' : row.gpu.vendor === 'NVIDIA' ? '#34C759' : '#FF9500',
                              }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setGpuRefId(row.gpu.id)}
                            title="Сделать базой 100%"
                            className="w-[104px] text-right font-mono text-[12px] whitespace-nowrap cursor-pointer hover:text-[#0071E3]"
                          >
                            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {pct}%
                            </span>
                            <span className="ml-1.5 text-[#6E6E73] dark:text-[#98989D]">
                              {row.avgFps} FPS
                            </span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
                        {formatNumber(row.synth)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        {row.power} Вт
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        ${row.price}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleGpuCompare(row.gpu.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                            inCompare
                              ? 'bg-[#0071E3]/12 text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#409CFF]'
                              : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.09] dark:hover:bg-white/[0.12]'
                          }`}
                        >
                          {inCompare ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Выбрана</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Сравнить</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                <th className="py-3.5 px-5 text-left font-medium w-10">#</th>
                <th className="py-3.5 px-3 text-left font-medium">Модель</th>
                <th className="py-3.5 px-3 text-left font-medium min-w-[200px]">
                  <button
                    type="button"
                    onClick={() => handleSort('perf')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>Игры (1080p, RTX 5090)</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-3 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('synth')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>Cinebench Multi</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-3 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('power')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>Игры, Вт</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-3 text-right font-medium whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <span>MSRP</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3.5 px-5 text-right font-medium whitespace-nowrap">Сравнение</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] tabular-nums">
              {filteredCpus.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6E6E73] dark:text-[#98989D]">
                    По вашему запросу процессоры не найдены.
                  </td>
                </tr>
              ) : (
                filteredCpus.map((row, idx) => {
                  const pct = Math.round((row.avgFps / cpuBaseFps) * 100);
                  const barW = Math.max(6, Math.round((row.avgFps / maxCpuFps) * 100));
                  const isBase = row.cpu.id === cpuRefId;
                  const inCompare = selectedCpuIds.includes(row.cpu.id);

                  return (
                    <tr
                      key={row.cpu.id}
                      className="hover:bg-black/[0.015] dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono text-[12px] text-[#8E8E93]">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
                          {row.cpu.name}
                        </div>
                        <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                          {row.cpu.pCoresLabel} · {row.cpu.l3CacheMb} МБ L3 · {row.cpu.socket}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${barW}%`,
                                backgroundColor: isBase ? '#0071E3' : row.cpu.vendor === 'AMD' ? '#FF9500' : '#AF52DE',
                              }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setCpuRefId(row.cpu.id)}
                            title="Сделать базой 100%"
                            className="w-[104px] text-right font-mono text-[12px] whitespace-nowrap cursor-pointer hover:text-[#0071E3]"
                          >
                            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {pct}%
                            </span>
                            <span className="ml-1.5 text-[#6E6E73] dark:text-[#98989D]">
                              {row.avgFps} FPS
                            </span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
                        {formatNumber(row.synth)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        {row.power} Вт
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                        ${row.price}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleCpuCompare(row.cpu.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                            inCompare
                              ? 'bg-[#0071E3]/12 text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#409CFF]'
                              : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.09] dark:hover:bg-white/[0.12]'
                          }`}
                        >
                          {inCompare ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Выбран</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Сравнить</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
