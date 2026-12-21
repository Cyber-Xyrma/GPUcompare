import {
  CpuSpec,
  GameSpec,
  GpuSpec,
  GraphicsPreset,
  Resolution,
  UpscalerMode,
} from '../data/benchmarks';

export interface GameFpsResult {
  avgFps: number;
  low1Fps: number;
  low01Fps: number;
  frameTimeMs: number;
  gpuPowerW: number;
  fpsPer10W: number;
  /** 0 = fully GPU limited, 100 = fully CPU limited */
  cpuBoundPct: number;
  gpuRawFps: number;
  cpuRawFps: number;
  limiter: 'GPU' | 'CPU' | 'Баланс';
}

const PRESET_GPU_MULTIPLIER: Record<GraphicsPreset, number> = {
  medium: 1.54,
  high: 1.24,
  ultra: 1.0,
  ultra_rt: 1.0, // RT penalty applied via game.rtPenalty and gpu.rtFactor
};

const PRESET_CPU_MULTIPLIER: Record<GraphicsPreset, number> = {
  medium: 1.12,
  high: 1.06,
  ultra: 1.0,
  ultra_rt: 0.90, // BVH build adds modest CPU overhead
};

/**
 * Computes realistic combined GPU + CPU gaming FPS using a smooth harmonic knee
 * so GPU-bound 4K compresses CPU gaps naturally, while 1080p high-FPS games expose CPU limits.
 */
export function computeGameFps(params: {
  gpu: GpuSpec;
  cpu: CpuSpec;
  game: GameSpec;
  resolution: Resolution;
  preset: GraphicsPreset;
  upscaler: UpscalerMode;
  ramBonus?: number; // e.g., 1.00 for DDR5-5600, 1.03 for DDR5-6000 CL28, 1.05 for DDR5-7200
}): GameFpsResult {
  const { gpu, cpu, game, resolution, preset, upscaler, ramBonus = 1.0 } = params;

  // 1. GPU ceiling calculation
  let resScale = 1.0;
  let gpuIndex = gpu.rasterIndex1080;
  if (resolution === '1440p') {
    resScale = game.scale1440;
    gpuIndex = gpu.rasterIndex1440;
  } else if (resolution === '4k') {
    resScale = game.scale4k;
    gpuIndex = gpu.rasterIndex4k;
  }

  let gpuRaw = game.baseFps1080Ultra * resScale * gpuIndex * PRESET_GPU_MULTIPLIER[preset];

  if (preset === 'ultra_rt' && game.rtPenalty < 1.0) {
    // Lower rtFactor hurts RT more heavily
    const effectiveRtPenalty = Math.min(0.95, game.rtPenalty * gpu.rtFactor);
    gpuRaw *= effectiveRtPenalty;
  }

  if (upscaler === 'upscaled') {
    // Upscaling yields greater relative gain at higher resolution
    const resUpscaleScale = resolution === '4k' ? 1.08 : resolution === '1440p' ? 1.0 : 0.88;
    const boost = 1 + (gpu.upscaleBoost - 1) * resUpscaleScale;
    gpuRaw *= boost;
  }

  // Slight VRAM pressure penalty for 8GB GPUs in ultra/4k modern titles
  if (gpu.vramGb <= 8 && (resolution === '4k' || (resolution === '1440p' && preset === 'ultra_rt'))) {
    const heavyVramGames = ['alan-wake-2', 'cyberpunk-2077', 'wukong', 'stalker-2', 'hogwarts-legacy'];
    if (heavyVramGames.includes(game.id)) {
      gpuRaw *= 0.81;
    }
  }

  // 2. CPU ceiling calculation
  // Cache-sensitive titles scale strongly with 3D V-Cache
  const cacheBonus = 1 + cpu.cacheSensitivityBonus * game.cacheSensitivity;
  const cpuRaw =
    game.cpuCap9800X3D *
    (cpu.gamingIndex / 1.0) *
    (cacheBonus / (1 + 0.14 * game.cacheSensitivity)) *
    PRESET_CPU_MULTIPLIER[preset] *
    ramBonus;

  // 3. Smooth bottleneck blending (super-ellipse / power mean p = -3.8)
  const p = 3.8;
  const combined = Math.pow(Math.pow(gpuRaw, -p) + Math.pow(cpuRaw, -p), -1 / p);
  const avgFps = Math.max(12, Math.round(combined));

  // Calculate how much of the frame limit is CPU vs GPU
  const cpuWeight = Math.pow(gpuRaw / cpuRaw, p);
  const cpuBoundPct = Math.round((cpuWeight / (1 + cpuWeight)) * 100);

  let limiter: 'GPU' | 'CPU' | 'Баланс' = 'GPU';
  if (cpuBoundPct >= 62) {
    limiter = 'CPU';
  } else if (cpuBoundPct >= 38) {
    limiter = 'Баланс';
  }

  // 1% low and 0.1% low blend GPU and CPU stability
  const low1Factor =
    gpu.low1Ratio * (1 - cpuBoundPct / 100) + cpu.low1Stability * (cpuBoundPct / 100);
  const vramStutter =
    gpu.vramGb <= 8 && (resolution === '4k' || (resolution === '1440p' && preset === 'ultra_rt'))
      ? 0.84
      : 1.0;

  const low1Fps = Math.max(8, Math.round(avgFps * (low1Factor - 0.02) * vramStutter));
  const low01Fps = Math.max(6, Math.round(low1Fps * 0.78));
  const frameTimeMs = Number((1000 / avgFps).toFixed(1));

  // GPU power scales down when CPU-bottlenecked
  const gpuLoadFraction = Math.min(1, Math.max(0.45, combined / gpuRaw));
  const gpuPowerW = Math.round(gpu.tdpW * (0.38 + 0.62 * gpuLoadFraction));
  const fpsPer10W = Number(((avgFps / Math.max(40, gpuPowerW)) * 10).toFixed(2));

  return {
    avgFps,
    low1Fps,
    low01Fps,
    frameTimeMs,
    gpuPowerW,
    fpsPer10W,
    cpuBoundPct,
    gpuRawFps: Math.round(gpuRaw),
    cpuRawFps: Math.round(cpuRaw),
    limiter,
  };
}

export function computeAverageResults(
  games: GameSpec[],
  params: Omit<Parameters<typeof computeGameFps>[0], 'game'>
): {
  avgFps: number;
  low1Fps: number;
  frameTimeMs: number;
  avgPowerW: number;
  fpsPer10W: number;
  avgCpuBoundPct: number;
  perGame: Array<{ game: GameSpec; result: GameFpsResult }>;
} {
  const perGame = games.map((game) => ({
    game,
    result: computeGameFps({ ...params, game }),
  }));

  const count = perGame.length || 1;
  // Geometric mean is standard for gaming benchmark averages so CS2 doesn't dominate
  const geoAvg = Math.round(
    Math.exp(perGame.reduce((acc, item) => acc + Math.log(Math.max(1, item.result.avgFps)), 0) / count)
  );
  const geoLow1 = Math.round(
    Math.exp(perGame.reduce((acc, item) => acc + Math.log(Math.max(1, item.result.low1Fps)), 0) / count)
  );
  const avgPowerW = Math.round(
    perGame.reduce((acc, item) => acc + item.result.gpuPowerW, 0) / count
  );
  const avgCpuBoundPct = Math.round(
    perGame.reduce((acc, item) => acc + item.result.cpuBoundPct, 0) / count
  );

  return {
    avgFps: geoAvg,
    low1Fps: geoLow1,
    frameTimeMs: Number((1000 / Math.max(1, geoAvg)).toFixed(1)),
    avgPowerW,
    fpsPer10W: Number(((geoAvg / Math.max(40, avgPowerW)) * 10).toFixed(2)),
    avgCpuBoundPct,
    perGame,
  };
}

export function formatDelta(value: number, baseline: number): { text: string; diff: number } {
  if (!baseline || baseline <= 0) return { text: '—', diff: 0 };
  const pct = Math.round(((value - baseline) / baseline) * 100);
  if (pct === 0) return { text: 'База', diff: 0 };
  return {
    text: pct > 0 ? `+${pct}%` : `${pct}%`,
    diff: pct,
  };
}

export function formatNumber(n: number): string {
  return n.toLocaleString('ru-RU');
}

export const RESOLUTION_LABELS: Record<Resolution, string> = {
  '1080p': '1080p',
  '1440p': '1440p',
  '4k': '4K',
};

export const PRESET_LABELS: Record<GraphicsPreset, string> = {
  medium: 'Средние',
  high: 'Высокие',
  ultra: 'Ультра',
  ultra_rt: 'Ультра + RT',
};

export const UPSCALER_LABELS: Record<UpscalerMode, string> = {
  native: 'Нативное',
  upscaled: 'DLSS / FSR',
};
