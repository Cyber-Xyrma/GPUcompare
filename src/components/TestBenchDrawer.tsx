import { useState } from 'react';
import { X, Sun, Moon, Trash2, Monitor } from 'lucide-react';
import { ComparisonPreset, TEST_BENCHES } from '../data/benchmarks';
import { SegmentedControl } from './SegmentedControl';

interface TestBenchDrawerProps {
  open: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: (next: 'light' | 'dark') => void;
  savedPresets: ComparisonPreset[];
  onDeletePreset: (id: string) => void;
  onLoadPreset: (preset: ComparisonPreset) => void;
}

export function TestBenchDrawer({
  open,
  onClose,
  theme,
  onToggleTheme,
  savedPresets,
  onDeletePreset,
  onLoadPreset,
}: TestBenchDrawerProps) {
  const [benchTab, setBenchTab] = useState<'gpu' | 'cpu'>('gpu');

  if (!open) return null;

  const bench = TEST_BENCHES[benchTab];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Характеристики тестового стенда"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Закрыть панель стенда"
        onClick={onClose}
        className="absolute inset-0 bg-black/30 dark:bg-black/60 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Drawer panel */}
      <aside className="relative z-10 flex h-full w-full max-w-[460px] flex-col bg-white dark:bg-[#1C1C1E] border-l border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur-xl px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-4 h-4 text-[#0071E3] dark:text-[#409CFF]" aria-hidden="true" />
            <h2 className="font-display text-[17px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              Тестовый стенд и настройки
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-full p-2 text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 px-6 py-6 space-y-7">
          {/* Appearance */}
          <div>
            <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] mb-2.5">
              Оформление интерфейса
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onToggleTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-[13px] font-medium border transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'border-[#0071E3] bg-[#0071E3]/8 text-[#0071E3]'
                    : 'border-black/[0.08] dark:border-white/[0.1] text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>Светлая</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-[13px] font-medium border transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-[#409CFF]'
                    : 'border-black/[0.08] dark:border-white/[0.1] text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Тёмная</span>
              </button>
            </div>
          </div>

          {/* Bench switch */}
          <div>
            <SegmentedControl
              ariaLabel="Выбор тестового стенда"
              value={benchTab}
              onChange={setBenchTab}
              fullWidth
              size="md"
              options={[
                { value: 'gpu', label: 'Стенд видеокарт' },
                { value: 'cpu', label: 'Стенд процессоров' },
              ]}
            />

            <div className="mt-5">
              <h3 className="font-display text-[16px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {bench.title}
              </h3>
              <p className="mt-1 text-[13px] text-[#6E6E73] dark:text-[#98989D]">
                {bench.subtitle} · Актуальность: {bench.updatedAt}
              </p>
            </div>

            <dl className="mt-5 divide-y divide-black/[0.06] dark:divide-white/[0.08] border-t border-b border-black/[0.06] dark:border-white/[0.08]">
              {bench.components.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 py-3 text-[13px]">
                  <dt className="text-[#6E6E73] dark:text-[#98989D] shrink-0">{row.label}</dt>
                  <dd className="text-right font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6">
              <h4 className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-3">
                Методика измерений
              </h4>
              <dl className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {bench.methodology.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-4 py-2.5 text-[12.5px]">
                    <dt className="text-[#6E6E73] dark:text-[#98989D] shrink-0">{row.label}</dt>
                    <dd className="text-right text-[#1D1D1F] dark:text-[#E5E5EA]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* User saved presets */}
          <div>
            <h4 className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-3">
              Сохранённые сравнения ({savedPresets.length})
            </h4>
            {savedPresets.length === 0 ? (
              <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                Нажмите «Сохранить набор» на экране видеокарт или процессоров, чтобы быстро возвращаться к своим подборкам.
              </p>
            ) : (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08] border-t border-b border-black/[0.06] dark:border-white/[0.08]">
                {savedPresets.map((preset) => (
                  <li key={preset.id} className="flex items-center justify-between gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadPreset(preset);
                        onClose();
                      }}
                      className="text-left min-w-0 cursor-pointer group"
                    >
                      <div className="text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#0071E3] dark:group-hover:text-[#409CFF] truncate">
                        {preset.name}
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D] truncate">
                        {preset.type === 'gpu' ? 'Видеокарты' : 'Процессоры'} · {preset.description}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      aria-label={`Удалить ${preset.name}`}
                      className="p-1.5 rounded-lg text-[#8E8E93] hover:text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
