export type StudioRenderMode = 'auto' | '3d-high' | '3d-lite' | '2d-classic';
export type ResolvedRenderMode = '3d-high' | '3d-lite' | '2d-classic';

export interface RenderEnvironmentSnapshot {
  viewportWidth: number;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  prefersReducedMotion: boolean;
  webglSupported: boolean;
}

export interface RenderQualityConfig {
  mode: ResolvedRenderMode;
  label: string;
  description: string;
  maxPixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  antialias: boolean;
  targetFps: number;
  enablePointerMoveRaycast: boolean;
}

export const RENDER_MODE_STORAGE_KEY = 'dang_bai_da_kenh_render_mode_v3';

export const RENDER_MODE_LABELS: Record<StudioRenderMode, string> = {
  auto: 'Tự động thông minh',
  '3d-high': '3D Đầy Đủ',
  '3d-lite': '3D Tiết Kiệm',
  '2d-classic': 'Studio 2D Kinh Điển',
};

export function detectOptimalRenderMode(
  env: RenderEnvironmentSnapshot
): ResolvedRenderMode {
  if (!env.webglSupported || env.prefersReducedMotion) {
    return '2d-classic';
  }
  const isMobile = env.viewportWidth > 0 && env.viewportWidth < 768;
  const isWeakCpu =
    typeof env.hardwareConcurrency === 'number' && env.hardwareConcurrency <= 4;
  const isLowRam =
    typeof env.deviceMemory === 'number' && env.deviceMemory <= 4;

  if (isMobile || isWeakCpu || isLowRam) {
    return '3d-lite';
  }
  return '3d-high';
}

export function resolveRenderMode(
  preference: StudioRenderMode,
  env: RenderEnvironmentSnapshot
): ResolvedRenderMode {
  if (!env.webglSupported) {
    return '2d-classic';
  }
  if (preference === 'auto') {
    return detectOptimalRenderMode(env);
  }
  return preference;
}

export function getRenderQualityConfig(
  mode: ResolvedRenderMode
): RenderQualityConfig {
  if (mode === '2d-classic') {
    return {
      mode: '2d-classic',
      label: 'Studio 2D Kinh Điển',
      description: 'Tắt hoàn toàn WebGL để đạt tốc độ tối đa trên mọi thiết bị.',
      maxPixelRatio: 1,
      shadows: false,
      shadowMapSize: 0,
      antialias: false,
      targetFps: 0,
      enablePointerMoveRaycast: false,
    };
  }
  if (mode === '3d-lite') {
    return {
      mode: '3d-lite',
      label: '3D Tiết Kiệm',
      description: 'Giảm đổ bóng và khóa 30 khung hình/giây, tối ưu cho điện thoại & máy yếu.',
      maxPixelRatio: 1,
      shadows: false,
      shadowMapSize: 512,
      antialias: false,
      targetFps: 30,
      enablePointerMoveRaycast: false,
    };
  }
  return {
    mode: '3d-high',
    label: '3D Đầy Đủ',
    description: 'Hiển thị đổ bóng mềm, khử răng cưa và chuyển động 60 khung hình/giây.',
    maxPixelRatio: 1.75,
    shadows: true,
    shadowMapSize: 1024,
    antialias: true,
    targetFps: 60,
    enablePointerMoveRaycast: true,
  };
}

export function probeWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export function readRenderEnvironment(): RenderEnvironmentSnapshot {
  if (typeof window === 'undefined') {
    return {
      viewportWidth: 1280,
      prefersReducedMotion: false,
      webglSupported: true,
    };
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    viewportWidth: window.innerWidth,
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    prefersReducedMotion:
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    webglSupported: probeWebGLSupport(),
  };
}
