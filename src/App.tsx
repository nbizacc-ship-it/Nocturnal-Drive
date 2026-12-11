import { Component, type ErrorInfo, type ReactNode, useEffect, useRef } from 'react';
import { radioController } from './audio/radioController';
import { GameRuntime } from './game/GameRuntime';
import { useGameStore } from './game/stateMachine';
import { AssetPreviewGallery } from './preview/AssetPreviewGallery';
import { CarRadioPanel } from './ui/CarRadioPanel';
import { MinimalHud } from './ui/MinimalHud';
import { PauseModal } from './ui/PauseModal';
import { SettingsPanel } from './ui/SettingsPanel';
import { TitleOverlay } from './ui/TitleOverlay';
import { TouchControlsOverlay } from './ui/TouchControlsOverlay';
import { WindshieldOverlay } from './ui/WindshieldOverlay';

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Nocturnal Asphalt UI error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.error) {
      return (
        <main className="fixed inset-0 flex items-center justify-center bg-[#070b12] p-6 text-[#f1f5f9]">
          <div className="max-w-md rounded-lg border border-[#3b1c26] bg-[#0b1019] p-6">
            <h1 className="font-display text-2xl font-bold">Unable to Start Game</h1>
            <p className="mt-2 text-sm text-[#94a3b8]">
              {this.state.error.message || 'An unexpected startup error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 cursor-pointer rounded bg-[#c51d35] px-4 py-2 text-sm font-semibold text-white hover:bg-[#dc2640]"
            >
              Reload
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const isAssetPreview =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('asset-preview') === '1';

  if (isAssetPreview) {
    return <AssetPreviewGallery />;
  }

  return (
    <AppErrorBoundary>
      <MainGameApp />
    </AppErrorBoundary>
  );
}

function MainGameApp() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<GameRuntime | null>(null);

  const phase = useGameStore((s) => s.phase);
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const platform = useGameStore((s) => s.settings.platform);
  const errorMessage = useGameStore((s) => s.errorMessage);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);

  useEffect(() => {
    radioController.init();
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const runtime = new GameRuntime(mount);
    runtimeRef.current = runtime;
    void runtime.init(autostart);

    return () => {
      runtime.dispose();
      runtimeRef.current = null;
      radioController.dispose();
    };
  }, []);

  const handleOpenSettingsFromHud = () => {
    runtimeRef.current?.pause();
    setSettingsOpen(true, 'graphics');
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#070b12]">
      {/* Dedicated isolated WebGL canvas container (never re-rendered by React HUD updates) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {phase === 'loading' && (
        <div
          className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#070b12]"
          data-testid="loading-screen"
        >
          <p className="font-display text-3xl font-bold tracking-wide text-[#f1f5f9]">
            NOCTURNAL ASPHALT
          </p>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-[#7c8ea6]">
            Initializing Physics & Scene
          </p>
        </div>
      )}

      {phase === 'error' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#070b12]/95 p-6"
          role="alert"
        >
          <div className="max-w-md bg-[#0b1019] border border-[#3b1c26] rounded-lg p-6">
            <h2 className="font-display text-2xl font-bold text-[#f1f5f9]">
              Unable to Start 3D Runtime
            </h2>
            <p className="mt-2 text-sm text-[#94a3b8]">
              {errorMessage ?? 'WebGL2 or physics initialization failed.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-4 py-2 bg-[#c51d35] hover:bg-[#dc2640] text-white text-sm font-semibold rounded cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      )}

      {phase === 'title' && !settingsOpen && (
        <TitleOverlay
          onStart={() => runtimeRef.current?.start()}
          onSelectPlatform={(p) => runtimeRef.current?.setPlatform(p)}
          onOpenSettings={(tab) => setSettingsOpen(true, tab ?? 'graphics')}
        />
      )}

      {phase === 'playing' && (
        <>
          <WindshieldOverlay />
          <MinimalHud
            onPause={() => runtimeRef.current?.pause()}
            onReset={() => runtimeRef.current?.resetVehicle()}
            onToggleCamera={() => runtimeRef.current?.toggleCameraMode()}
            onOpenSettings={handleOpenSettingsFromHud}
          />
          <CarRadioPanel />
          {platform === 'phone' && (
            <TouchControlsOverlay touchInput={runtimeRef.current?.getTouchInput() ?? null} />
          )}
        </>
      )}

      {phase === 'paused' && !settingsOpen && (
        <PauseModal
          onResume={() => runtimeRef.current?.resume()}
          onReset={() => runtimeRef.current?.resetVehicle()}
          onOpenSettings={() => setSettingsOpen(true, 'graphics')}
          onReturnTitle={() => runtimeRef.current?.returnToTitle()}
        />
      )}

      {settingsOpen && (
        <SettingsPanel
          onClose={() => setSettingsOpen(false)}
          onChangeQuality={(preset) => runtimeRef.current?.setQuality(preset)}
          onChangeCamera={(mode) => runtimeRef.current?.setCameraMode(mode)}
          onChangePlatform={(p) => runtimeRef.current?.setPlatform(p)}
          onSyncInputSettings={() => runtimeRef.current?.syncInputPreferences()}
          onSuspendKeyboardCapture={(suspended) =>
            runtimeRef.current?.suspendKeyboardCapture(suspended)
          }
        />
      )}
    </main>
  );
}
