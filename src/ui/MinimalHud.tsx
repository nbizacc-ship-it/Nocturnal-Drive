import type { FC } from 'react';
import { Camera, Pause, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useGameStore } from '../game/stateMachine';

interface MinimalHudProps {
  onPause: () => void;
  onReset: () => void;
  onToggleCamera: () => void;
  onOpenSettings: () => void;
}

export const MinimalHud: FC<MinimalHudProps> = ({
  onPause,
  onReset,
  onToggleCamera,
  onOpenSettings,
}) => {
  const hud = useGameStore((s) => s.hud);
  const settings = useGameStore((s) => s.settings);
  const gamepadNotice = useGameStore((s) => s.gamepadNotice);

  const isPhone = settings.platform === 'phone';
  const isPlayStation = settings.platform === 'playstation';

  const telemetryCard = settings.showSpeedometer ? (
    <div
      className={`flex flex-col gap-0.5 bg-[#070b12]/80 border border-[#192334]/85 rounded ${
        isPhone ? 'px-3 py-1.5' : 'px-3.5 py-2 gap-1'
      }`}
    >
      <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.16em] text-[#7c8ea6]">
        <span className="truncate max-w-[12rem]">{hud.districtLabel}</span>
        <span className="font-mono-tabular text-[#cbd5e1] shrink-0">
          {hud.circuitKm.toFixed(1)} / 120 km
        </span>
      </div>
      <div className="flex items-baseline gap-3 sm:gap-4">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`font-mono-tabular font-semibold tracking-tight text-[#f1f5f9] ${
              isPhone ? 'text-2xl' : 'text-3xl'
            }`}
          >
            {hud.speedKmh}
          </span>
          <span className="text-[11px] uppercase tracking-wider text-[#7c8ea6]">km/h</span>
        </div>
        <div className="h-4 w-px bg-[#1f2c40]" aria-hidden="true" />
        <div className="flex items-baseline gap-1.5">
          <span className="text-[11px] uppercase tracking-wider text-[#7c8ea6]">Gear</span>
          <span
            className={`font-mono-tabular text-base sm:text-lg font-semibold ${
              hud.gear === 'R' ? 'text-[#e11d48]' : 'text-[#9cb8e8]'
            }`}
          >
            {hud.gear}
          </span>
        </div>
        <div className="h-4 w-px bg-[#1f2c40]" aria-hidden="true" />
        <div className="flex items-baseline gap-1">
          <span className="font-mono-tabular text-xs sm:text-sm text-[#cbd5e1]">
            {hud.distanceMeters}
          </span>
          <span className="text-[11px] text-[#7c8ea6]">m</span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between pt-[max(0.875rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:p-4 md:p-7"
      data-testid="hud-overlay"
    >
      {/* Top Bar: controller connection banner + utility bar (+ compact mobile telemetry beneath) */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-start gap-3">
          <div className="min-w-0">
            {gamepadNotice && (
              <div
                className="px-3 py-1.5 bg-[#0a0f18]/88 border border-[#2a3b55] rounded text-xs text-[#cbd5e1]"
                role="status"
              >
                {gamepadNotice}
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Switch camera (current: ${settings.cameraMode})`}
              title={`Camera: ${
                settings.cameraMode === 'chase'
                  ? 'Low Chase'
                  : settings.cameraMode === 'hood'
                    ? 'Hood'
                    : 'Orbit'
              }`}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCamera();
              }}
              className={`${
                isPhone ? 'h-11 px-3.5' : 'h-9 px-3'
              } flex items-center gap-1.5 bg-[#0a0f18]/85 hover:bg-[#131d2d] border border-[#1f2c40] text-[#cbd5e1] text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap`}
            >
              <Camera className="w-3.5 h-3.5 text-[#8aa4c8]" />
              <span>
                {settings.cameraMode === 'chase'
                  ? 'Chase'
                  : settings.cameraMode === 'hood'
                    ? 'Hood'
                    : 'Orbit'}
              </span>
              {isPlayStation && <span className="text-[10px] text-[#7c8ea6]">(△)</span>}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Reset vehicle"
              title="Reset Vehicle"
              onClick={(e) => {
                e.currentTarget.blur();
                onReset();
              }}
              className={`${
                isPhone ? 'w-11 h-11' : 'w-9 h-9'
              } flex items-center justify-center bg-[#0a0f18]/85 hover:bg-[#131d2d] border border-[#1f2c40] text-[#cbd5e1] rounded transition-colors cursor-pointer`}
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open settings"
              title="Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className={`${
                isPhone ? 'w-11 h-11' : 'w-9 h-9'
              } flex items-center justify-center bg-[#0a0f18]/85 hover:bg-[#131d2d] border border-[#1f2c40] text-[#cbd5e1] rounded transition-colors cursor-pointer`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause simulation"
              title="Pause"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className={`${
                isPhone ? 'w-11 h-11' : 'w-9 h-9'
              } flex items-center justify-center bg-[#0a0f18]/85 hover:bg-[#131d2d] border border-[#1f2c40] text-[#cbd5e1] rounded transition-colors cursor-pointer`}
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isPhone && (
          <div
            className="flex items-start"
            data-testid="hud-telemetry"
            data-speed={hud.speedKmh}
            data-gear={hud.gear}
            data-distance={hud.distanceMeters}
          >
            {telemetryCard}
          </div>
        )}
      </div>

      {/* Desktop / Controller telemetry readout at bottom-left */}
      {!isPhone && (
        <div
          className="flex items-end justify-between"
          data-testid="hud-telemetry"
          data-speed={hud.speedKmh}
          data-gear={hud.gear}
          data-distance={hud.distanceMeters}
        >
          {telemetryCard ?? <div />}
        </div>
      )}
    </div>
  );
};
