import { Plus, X, ChevronDown, Bookmark } from 'lucide-react';
import { ComparisonPreset, SERIES_COLORS } from '../data/benchmarks';

export interface SelectableItem {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  vendor: string;
  group?: string;
}

interface HardwarePickerProps {
  items: SelectableItem[];
  selectedIds: string[];
  baselineId: string;
  onChangeSelected: (ids: string[]) => void;
  onChangeBaseline: (id: string) => void;
  maxSlots?: number;
  presets: ComparisonPreset[];
  onApplyPreset: (preset: ComparisonPreset) => void;
  onSavePreset: () => void;
  entityLabel: string;
}

export function HardwarePicker({
  items,
  selectedIds,
  baselineId,
  onChangeSelected,
  onChangeBaseline,
  maxSlots = 4,
  presets,
  onApplyPreset,
  onSavePreset,
  entityLabel,
}: HardwarePickerProps) {
  const handleSwap = (slotIdx: number, newId: string) => {
    if (selectedIds.includes(newId)) return;
    const next = [...selectedIds];
    const oldId = next[slotIdx];
    next[slotIdx] = newId;
    onChangeSelected(next);
    if (baselineId === oldId) {
      onChangeBaseline(newId);
    }
  };

  const handleRemove = (slotIdx: number) => {
    if (selectedIds.length <= 2) return;
    const removed = selectedIds[slotIdx];
    const next = selectedIds.filter((_, i) => i !== slotIdx);
    onChangeSelected(next);
    if (baselineId === removed) {
      onChangeBaseline(next[0]);
    }
  };

  const handleAdd = () => {
    if (selectedIds.length >= maxSlots) return;
    const candidate = items.find((i) => !selectedIds.includes(i.id));
    if (!candidate) return;
    onChangeSelected([...selectedIds, candidate.id]);
  };

  return (
    <section
      aria-label={`Выбор ${entityLabel}`}
      className="rounded-2xl bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 border border-black/[0.06] dark:border-white/[0.08]"
    >
      {/* Top row: presets & save */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] mr-1">
            Подборки:
          </span>
          {presets.map((preset) => {
            const isMatch =
              preset.ids.length === selectedIds.length &&
              preset.ids.every((id) => selectedIds.includes(id));
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] ${
                  isMatch
                    ? 'bg-[#0071E3]/12 text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#409CFF]'
                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#1D1D1F] dark:text-[#E5E5EA] hover:bg-black/[0.08] dark:hover:bg-white/[0.12]'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onSavePreset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium text-[#0071E3] dark:text-[#409CFF] hover:bg-[#0071E3]/8 dark:hover:bg-[#0A84FF]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
        >
          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Сохранить набор</span>
        </button>
      </div>

      {/* Slots grid */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {selectedIds.map((id, idx) => {
          const item = items.find((i) => i.id === id);
          if (!item) return null;
          const color = SERIES_COLORS[idx % SERIES_COLORS.length];
          const isBase = baselineId === id;

          return (
            <div
              key={`${id}-${idx}`}
              className="group relative flex flex-col justify-between rounded-xl bg-[#F5F5F7]/75 dark:bg-[#2C2C2E]/70 p-3.5 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#98989D] truncate">
                    {item.vendor} · {item.subtitle}
                  </span>
                </div>
                {selectedIds.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label={`Убрать ${item.name}`}
                    className="p-1 -mr-1 rounded-md text-[#8E8E93] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="relative">
                <select
                  aria-label={`Выбрать модель для позиции ${idx + 1}`}
                  value={id}
                  onChange={(e) => handleSwap(idx, e.target.value)}
                  className="w-full appearance-none bg-transparent pr-7 font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none cursor-pointer truncate"
                >
                  {(() => {
                    const hasGroups = items.some((o) => Boolean(o.group));
                    if (!hasGroups) {
                      return items.map((opt) => (
                        <option
                          key={opt.id}
                          value={opt.id}
                          disabled={selectedIds.includes(opt.id) && opt.id !== id}
                          className="bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7]"
                        >
                          {opt.shortName} — {opt.subtitle}
                        </option>
                      ));
                    }
                    const groups = Array.from(new Set(items.map((o) => o.group ?? 'Другие')));
                    return groups.map((groupLabel) => (
                      <optgroup
                        key={groupLabel}
                        label={groupLabel}
                        className="bg-white dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#98989D]"
                      >
                        {items
                          .filter((o) => (o.group ?? 'Другие') === groupLabel)
                          .map((opt) => (
                            <option
                              key={opt.id}
                              value={opt.id}
                              disabled={selectedIds.includes(opt.id) && opt.id !== id}
                              className="bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7]"
                            >
                              {opt.shortName} — {opt.subtitle}
                            </option>
                          ))}
                      </optgroup>
                    ));
                  })()}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E8E93]"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onChangeBaseline(id)}
                  className={`text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isBase
                      ? 'text-[#0071E3] dark:text-[#409CFF]'
                      : 'text-[#8E8E93] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  {isBase ? 'Точка отсчёта (100%)' : 'Сделать базой'}
                </button>
              </div>
            </div>
          );
        })}

        {selectedIds.length < maxSlots && (
          <button
            type="button"
            onClick={handleAdd}
            className="flex flex-col items-center justify-center gap-1.5 min-h-[104px] rounded-xl border border-dashed border-black/[0.14] dark:border-white/[0.16] text-[#6E6E73] dark:text-[#98989D] hover:border-[#0071E3]/60 hover:text-[#0071E3] dark:hover:text-[#409CFF] hover:bg-[#0071E3]/[0.03] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span className="text-[13px] font-medium">Добавить к сравнению</span>
          </button>
        )}
      </div>
    </section>
  );
}
