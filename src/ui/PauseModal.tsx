import type { FC } from 'react';
import { useGameStore } from '../game/stateMachine';

interface PauseModalProps {
  onResume: () => void;
  onReset: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: FC<PauseModalProps> = ({
  onResume,
  onReset,
  onOpenSettings,
  onReturnTitle,
}) => {
  const platform = useGameStore((s) => s.settings.platform);

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#04070c]/75 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      data-testid="pause-modal"
    >
      <div className="w-full max-w-sm max-h-[92vh] overflow-y-auto bg-[#0b1019] border border-[#1f2c40] rounded-lg p-5 sm:p-7 shadow-2xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[#7c8ea6] mb-1">
          Simulation Paused ·{' '}
          {platform === 'playstation'
            ? 'PlayStation Controller'
            : platform === 'phone'
              ? 'Phone Touch'
              : 'PC Desktop'}
        </p>
        <h2 id="pause-title" className="font-display text-2xl sm:text-3xl font-bold text-[#f1f5f9]">
          NOCTURNAL ASPHALT
        </h2>

        <div className="mt-4 sm:mt-6 flex flex-col gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full py-2.5 px-4 bg-[#c51d35] hover:bg-[#dc2640] text-white text-sm font-semibold rounded transition-colors cursor-pointer text-center"
          >
            Resume Drive
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onReset();
              onResume();
            }}
            className="w-full py-2.5 px-4 bg-[#121a28] hover:bg-[#1a2538] border border-[#243247] text-[#e2e8f0] text-sm font-medium rounded transition-colors cursor-pointer text-center"
          >
            Reset Vehicle
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="w-full py-2.5 px-4 bg-[#121a28] hover:bg-[#1a2538] border border-[#243247] text-[#e2e8f0] text-sm font-medium rounded transition-colors cursor-pointer text-center"
          >
            Settings & Controls
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnTitle();
            }}
            className="w-full py-2.5 px-4 bg-transparent hover:bg-[#121a28] border border-[#1c2638] text-[#94a3b8] text-sm font-medium rounded transition-colors cursor-pointer text-center"
          >
            Change Platform / Title
          </button>
        </div>
      </div>
    </div>
  );
};
