import { useEffect, useMemo, useState } from 'react';
import { Sun, Moon, X } from 'lucide-react';
import {
  ComparisonPreset,
  CPUS,
  DEFAULT_PRESETS,
  GPUS,
  GraphicsPreset,
  Resolution,
} from './data/benchmarks';
import { AppTab, TopNav } from './components/TopNav';
import { GpuCompareView } from './components/GpuCompareView';
import { CpuCompareView } from './components/CpuCompareView';
import { RigBuilderView } from './components/RigBuilderView';
import { RankingView } from './components/RankingView';
import { TestBenchDrawer } from './components/TestBenchDrawer';

const STORAGE_THEME_KEY = 'silicon_bench_theme';
const STORAGE_PRESETS_KEY = 'silicon_bench_saved_presets';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('gpu');
  const [benchOpen, setBenchOpen] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Saved user presets in localStorage
  const [userPresets, setUserPresets] = useState<ComparisonPreset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(userPresets));
    } catch {
      // ignore
    }
  }, [userPresets]);

  // Save preset modal state (replaces window.prompt)
  const [saveDialogType, setSaveDialogType] = useState<'gpu' | 'cpu' | null>(null);
  const [presetNameInput, setPresetNameInput] = useState('');

  // GPU comparison state
  const [gpuIds, setGpuIds] = useState<string[]>([
    'rtx-5090',
    'rtx-4090',
    'rtx-5080',
    'rx-7900-xtx',
  ]);
  const [gpuBaselineId, setGpuBaselineId] = useState<string>('rx-7900-xtx');
  const [gpuResolution, setGpuResolution] = useState<Resolution>('4k');
  const [gpuPreset, setGpuPreset] = useState<GraphicsPreset>('ultra');

  // CPU comparison state
  const [cpuIds, setCpuIds] = useState<string[]>([
    'ryzen-7-9800x3d',
    'ryzen-7-7800x3d',
    'core-ultra-9-285k',
    'core-i9-14900k',
  ]);
  const [cpuBaselineId, setCpuBaselineId] = useState<string>('core-i9-14900k');
  const [pairedGpuId, setPairedGpuId] = useState<string>('rtx-5090');
  const [cpuResolution, setCpuResolution] = useState<Resolution>('1080p');

  const gpuPresets = useMemo(
    () => [
      ...DEFAULT_PRESETS.filter((p) => p.type === 'gpu'),
      ...userPresets.filter((p) => p.type === 'gpu'),
    ],
    [userPresets]
  );

  const cpuPresets = useMemo(
    () => [
      ...DEFAULT_PRESETS.filter((p) => p.type === 'cpu'),
      ...userPresets.filter((p) => p.type === 'cpu'),
    ],
    [userPresets]
  );

  const applyPreset = (preset: ComparisonPreset) => {
    if (preset.type === 'gpu') {
      setGpuIds(preset.ids);
      setGpuBaselineId(preset.ids[preset.ids.length - 1]);
      setGpuResolution(preset.resolution);
      if (preset.preset) setGpuPreset(preset.preset);
      setActiveTab('gpu');
    } else {
      setCpuIds(preset.ids);
      setCpuBaselineId(preset.ids[preset.ids.length - 1]);
      setCpuResolution(preset.resolution);
      if (preset.pairedGpuId) setPairedGpuId(preset.pairedGpuId);
      setActiveTab('cpu');
    }
  };

  const openSaveDialog = (type: 'gpu' | 'cpu') => {
    setSaveDialogType(type);
    setPresetNameInput('');
  };

  const handleConfirmSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetNameInput.trim();
    if (!trimmed || !saveDialogType) return;

    const ids = saveDialogType === 'gpu' ? gpuIds : cpuIds;
    const names = ids
      .map((id) =>
        saveDialogType === 'gpu'
          ? GPUS.find((g) => g.id === id)?.shortName
          : CPUS.find((c) => c.id === id)?.shortName
      )
      .filter(Boolean)
      .join(', ');

    const newPreset: ComparisonPreset = {
      id: `user-${Date.now()}`,
      name: trimmed,
      type: saveDialogType,
      description: names,
      ids: [...ids],
      resolution: saveDialogType === 'gpu' ? gpuResolution : cpuResolution,
      preset: saveDialogType === 'gpu' ? gpuPreset : undefined,
      pairedGpuId: saveDialogType === 'cpu' ? pairedGpuId : undefined,
    };

    setUserPresets((prev) => [...prev, newPreset]);
    setSaveDialogType(null);
    setPresetNameInput('');
  };

  const handleDeletePreset = (id: string) => {
    setUserPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const toggleGpuCompare = (id: string) => {
    setGpuIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev;
        const next = prev.filter((x) => x !== id);
        if (gpuBaselineId === id) setGpuBaselineId(next[0]);
        return next;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const toggleCpuCompare = (id: string) => {
    setCpuIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev;
        const next = prev.filter((x) => x !== id);
        if (cpuBaselineId === id) setCpuBaselineId(next[0]);
        return next;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F7] dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7]">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenBench={() => setBenchOpen(true)}
      />

      <main className="flex-1 mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'gpu' && (
          <GpuCompareView
            selectedIds={gpuIds}
            baselineId={gpuBaselineId}
            onChangeSelected={setGpuIds}
            onChangeBaseline={setGpuBaselineId}
            resolution={gpuResolution}
            onChangeResolution={setGpuResolution}
            preset={gpuPreset}
            onChangePreset={setGpuPreset}
            presets={gpuPresets}
            onApplyPreset={applyPreset}
            onSavePreset={() => openSaveDialog('gpu')}
            onOpenBench={() => setBenchOpen(true)}
            theme={theme}
          />
        )}

        {activeTab === 'cpu' && (
          <CpuCompareView
            selectedIds={cpuIds}
            baselineId={cpuBaselineId}
            onChangeSelected={setCpuIds}
            onChangeBaseline={setCpuBaselineId}
            pairedGpuId={pairedGpuId}
            onChangePairedGpu={setPairedGpuId}
            resolution={cpuResolution}
            onChangeResolution={setCpuResolution}
            presets={cpuPresets}
            onApplyPreset={applyPreset}
            onSavePreset={() => openSaveDialog('cpu')}
            onOpenBench={() => setBenchOpen(true)}
            theme={theme}
          />
        )}

        {activeTab === 'rig' && <RigBuilderView />}

        {activeTab === 'ranking' && (
          <RankingView
            selectedGpuIds={gpuIds}
            selectedCpuIds={cpuIds}
            onToggleGpuCompare={toggleGpuCompare}
            onToggleCpuCompare={toggleCpuCompare}
          />
        )}
      </main>

      <footer className="border-t border-black/[0.06] dark:border-white/[0.08] py-6">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
          <div>
            Silicon Bench · Справочные и расчётные оценки на основе открытых тестов железа (декабрь 2026)
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setBenchOpen(true)}
              className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
            >
              Тестовые стенды
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="inline-flex items-center gap-1.5 hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Тёмная тема</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Светлая тема</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      <TestBenchDrawer
        open={benchOpen}
        onClose={() => setBenchOpen(false)}
        theme={theme}
        onToggleTheme={setTheme}
        savedPresets={userPresets}
        onDeletePreset={handleDeletePreset}
        onLoadPreset={applyPreset}
      />

      {/* Save preset modal */}
      {saveDialogType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Сохранить подборку"
        >
          <button
            type="button"
            aria-label="Закрыть окно"
            onClick={() => setSaveDialogType(null)}
            className="absolute inset-0 bg-black/30 dark:bg-black/60 backdrop-blur-[2px] cursor-pointer"
          />
          <form
            onSubmit={handleConfirmSavePreset}
            className="relative z-10 w-full max-w-[380px] rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-[17px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Сохранить подборку
              </h3>
              <button
                type="button"
                onClick={() => setSaveDialogType(null)}
                className="p-1.5 rounded-full text-[#8E8E93] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] cursor-pointer"
                aria-label="Закрыть"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mb-4">
              Набор сохранится локально в браузере и появится в списке подборок и в меню «Стенд».
            </p>
            <input
              type="text"
              autoFocus
              value={presetNameInput}
              onChange={(e) => setPresetNameInput(e.target.value)}
              placeholder={
                saveDialogType === 'gpu' ? 'Например: Мой апгрейд 4K' : 'Например: Выбор для CS2'
              }
              maxLength={40}
              className="w-full rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] px-3.5 py-2.5 text-[14px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveDialogType(null)}
                className="px-4 py-2 rounded-xl text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={!presetNameInput.trim()}
                className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[#0071E3] text-white hover:bg-[#0077ED] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
