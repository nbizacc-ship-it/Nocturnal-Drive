import type * as THREE from 'three';
import type { QualityPreset } from '../config';

export interface HardwareCapabilities {
  browserLabel: string;
  webgl2Supported: boolean;
  webgpuSupported: boolean;
  webgpuAdapterAvailable: boolean | null;
  gpuRenderer: string;
  isSoftwareGl: boolean;
  maxTextureSize: number;
  maxCubeMapSize: number;
  maxAnisotropy: number;
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
  renderWidthPx: number;
  renderHeightPx: number;
  activeBackend: 'WebGL 2';
  recommendedQuality: QualityPreset;
  consoleSupportNote: string;
}

export function detectBrowserLabel(ua: string): string {
  if (/Edg\//i.test(ua)) return 'Microsoft Edge';
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chromium / Google Chrome';
  if (/Firefox\//i.test(ua)) return 'Mozilla Firefox';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Apple Safari';
  return 'Standard Web Browser';
}

export function recommendQualityFromHardware(caps: {
  webgl2Supported: boolean;
  isSoftwareGl: boolean;
  maxTextureSize: number;
  maxAnisotropy: number;
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
}): QualityPreset {
  if (!caps.webgl2Supported || caps.isSoftwareGl) {
    return 'medium';
  }
  const mem = caps.deviceMemoryGb ?? 4;
  const cores = caps.hardwareConcurrency ?? 4;
  if (caps.maxTextureSize >= 16384 && caps.maxAnisotropy >= 16 && mem >= 8 && cores >= 8) {
    return 'ultra';
  }
  if (caps.maxTextureSize >= 8192 && caps.maxAnisotropy >= 8 && mem >= 4 && cores >= 4) {
    return 'high';
  }
  if (caps.maxTextureSize >= 4096) {
    return 'medium';
  }
  return 'low';
}

export function readInitialHardwareCapabilities(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): HardwareCapabilities {
  const gl = renderer.getContext();
  const webgl2Supported =
    typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;

  let gpuRenderer = 'WebGL Graphics Adapter';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    gpuRenderer = String(gl.getParameter(param) ?? gpuRenderer);
  } catch {
    // Keep fallback label
  }

  const maxTextureSize = Number(renderer.capabilities.maxTextureSize || 4096);
  const maxCubeMapSize = Number(renderer.capabilities.maxCubemapSize || 2048);
  const maxAnisotropy = Number(renderer.capabilities.getMaxAnisotropy() || 1);

  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number; gpu?: unknown }) : undefined;
  const ua = nav?.userAgent ?? '';
  const webgpuSupported = Boolean(nav && 'gpu' in nav && nav.gpu);

  const recommendedQuality = recommendQualityFromHardware({
    webgl2Supported,
    isSoftwareGl,
    maxTextureSize,
    maxAnisotropy,
    deviceMemoryGb: nav?.deviceMemory,
    hardwareConcurrency: nav?.hardwareConcurrency,
  });

  const drawingSize = { width: renderer.domElement.width, height: renderer.domElement.height };
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900;

  return {
    browserLabel: detectBrowserLabel(ua),
    webgl2Supported,
    webgpuSupported,
    webgpuAdapterAvailable: webgpuSupported ? null : false,
    gpuRenderer,
    isSoftwareGl,
    maxTextureSize,
    maxCubeMapSize,
    maxAnisotropy,
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    viewportWidth,
    viewportHeight,
    renderWidthPx: drawingSize.width,
    renderHeightPx: drawingSize.height,
    activeBackend: 'WebGL 2',
    recommendedQuality,
    consoleSupportNote:
      'PlayStation DualShock/DualSense input is supported via the standard Browser Gamepad API on desktop and mobile browsers; direct console browser execution is not verified.',
  };
}

export async function probeWebGpuAdapterAvailability(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    gpu?: { requestAdapter?: () => Promise<unknown | null> };
  };
  if (!nav.gpu || typeof nav.gpu.requestAdapter !== 'function') {
    return false;
  }
  try {
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}
