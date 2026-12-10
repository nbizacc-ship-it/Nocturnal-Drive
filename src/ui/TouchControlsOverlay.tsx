import { useRef, useState, type FC, type PointerEvent as ReactPointerEvent } from 'react';
import type { TouchInput } from '../game/input/TouchInput';
import { useGameStore } from '../game/stateMachine';

interface TouchControlsOverlayProps {
  touchInput: TouchInput | null;
}

export const TouchControlsOverlay: FC<TouchControlsOverlayProps> = ({ touchInput }) => {
  const style = useGameStore((s) => s.settings.touchSteeringStyle);
  const [steerVisual, setSteerVisual] = useState(0);
  const [gasActive, setGasActive] = useState(false);
  const [brakeActive, setBrakeActive] = useState(false);
  const [hbActive, setHbActive] = useState(false);
  const [portraitHintDismissed, setPortraitHintDismissed] = useState(false);

  const steerPointerId = useRef<number | null>(null);
  const gasPointerId = useRef<number | null>(null);
  const brakePointerId = useRef<number | null>(null);
  const hbPointerId = useRef<number | null>(null);
  const steerPadRef = useRef<HTMLDivElement | null>(null);

  const updateSteerFromPointer = (clientX: number) => {
    const el = steerPadRef.current;
    if (!el || !touchInput) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const radius = Math.max(24, rect.width * 0.42);
    const norm = Math.min(1, Math.max(-1, (clientX - centerX) / radius));
    touchInput.setSteer(norm);
    setSteerVisual(norm);
  };

  const handleSteerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (steerPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    steerPointerId.current = e.pointerId;
    updateSteerFromPointer(e.clientX);
  };

  const handleSteerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (steerPointerId.current !== e.pointerId) return;
    updateSteerFromPointer(e.clientX);
  };

  const handleSteerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (steerPointerId.current !== e.pointerId) return;
    steerPointerId.current = null;
    touchInput?.setSteer(0);
    setSteerVisual(0);
  };

  const handlePedalDown = (
    kind: 'gas' | 'brake' | 'hb',
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (kind === 'gas') {
      gasPointerId.current = e.pointerId;
      touchInput?.setThrottle(1);
      setGasActive(true);
    } else if (kind === 'brake') {
      brakePointerId.current = e.pointerId;
      touchInput?.setBrake(1);
      setBrakeActive(true);
    } else {
      hbPointerId.current = e.pointerId;
      touchInput?.setHandbrake(true);
      setHbActive(true);
    }
  };

  const handlePedalUp = (
    kind: 'gas' | 'brake' | 'hb',
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (kind === 'gas' && gasPointerId.current === e.pointerId) {
      gasPointerId.current = null;
      touchInput?.setThrottle(0);
      setGasActive(false);
    } else if (kind === 'brake' && brakePointerId.current === e.pointerId) {
      brakePointerId.current = null;
      touchInput?.setBrake(0);
      setBrakeActive(false);
    } else if (kind === 'hb' && hbPointerId.current === e.pointerId) {
      hbPointerId.current = null;
      touchInput?.setHandbrake(false);
      setHbActive(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none touch-none"
      data-testid="touch-controls"
    >
      {/* Non-blocking portrait orientation hint */}
      {!portraitHintDismissed && (
        <div className="portrait:flex hidden fixed top-[8.75rem] left-3.5 right-3.5 z-20 pointer-events-auto max-w-xs items-center justify-between gap-3 px-3 py-1.5 bg-[#070b12]/88 border border-[#243247] rounded text-xs text-[#cbd5e1]">
          <span>Landscape mode recommended for wider road visibility</span>
          <button
            type="button"
            onClick={() => setPortraitHintDismissed(true)}
            className="text-[#94a3b8] hover:text-white underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Left Side: Continuous Virtual Steering Wheel or Analog Joystick */}
      <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-[max(0.875rem,env(safe-area-inset-left))] sm:left-[max(1.5rem,env(safe-area-inset-left))] pointer-events-auto touch-none">
        <div
          ref={steerPadRef}
          role="slider"
          aria-label="Touch steering control"
          aria-valuemin={-100}
          aria-valuemax={100}
          aria-valuenow={Math.round(steerVisual * 100)}
          tabIndex={-1}
          onPointerDown={handleSteerDown}
          onPointerMove={handleSteerMove}
          onPointerUp={handleSteerUp}
          onPointerCancel={handleSteerUp}
          className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-[#070b12]/55 border border-white/15 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
        >
          {style === 'wheel' ? (
            <div
              className="w-[5.25rem] h-[5.25rem] sm:w-28 sm:h-28 rounded-full border-[5px] border-[#94a3b8]/75 relative flex items-center justify-center transition-transform duration-75"
              style={{ transform: `rotate(${steerVisual * 62}deg)` }}
            >
              {/* Top center crimson stripe */}
              <div className="absolute -top-1.5 w-2.5 h-3.5 rounded-sm bg-[#c51d35]" />
              {/* Horizontal wheel spoke */}
              <div className="w-full h-2.5 bg-[#1e293b]/85 border-y border-white/15" />
              <div className="absolute w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#0b1019] border border-white/25" />
            </div>
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              <div className="w-20 sm:w-24 h-1 rounded-full bg-white/15" />
              <div
                className="absolute w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#152033]/90 border-2 border-[#cbd5e1]/60 transition-transform duration-75"
                style={{ transform: `translateX(${steerVisual * 36}px)` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Right Side: Brake Pedal, Accelerator Pedal, Handbrake */}
      <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(0.875rem,env(safe-area-inset-right))] sm:right-[max(1.5rem,env(safe-area-inset-right))] pointer-events-auto touch-none flex items-end gap-2 sm:gap-3">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Touch handbrake"
          onPointerDown={(e) => handlePedalDown('hb', e)}
          onPointerUp={(e) => handlePedalUp('hb', e)}
          onPointerCancel={(e) => handlePedalUp('hb', e)}
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-md border text-xs font-semibold tracking-wider transition-colors touch-none ${
            hbActive
              ? 'bg-[#c51d35]/85 border-[#f43f5e] text-white'
              : 'bg-[#070b12]/60 border-white/15 text-[#cbd5e1]'
          }`}
        >
          HB
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Touch brake and reverse pedal"
          onPointerDown={(e) => handlePedalDown('brake', e)}
          onPointerUp={(e) => handlePedalUp('brake', e)}
          onPointerCancel={(e) => handlePedalUp('brake', e)}
          className={`w-14 sm:w-[4.5rem] h-20 sm:h-24 rounded-md border flex flex-col items-center justify-center gap-1 transition-colors touch-none ${
            brakeActive
              ? 'bg-[#9f1239]/80 border-[#f43f5e] text-white'
              : 'bg-[#070b12]/60 border-white/20 text-[#cbd5e1]'
          }`}
        >
          <span className="text-[11px] font-semibold tracking-wider">BRAKE</span>
          <span className="text-[10px] text-[#94a3b8]">REV</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Touch accelerator pedal"
          onPointerDown={(e) => handlePedalDown('gas', e)}
          onPointerUp={(e) => handlePedalUp('gas', e)}
          onPointerCancel={(e) => handlePedalUp('gas', e)}
          className={`w-16 sm:w-20 h-24 sm:h-28 rounded-md border flex flex-col items-center justify-center gap-1 transition-colors touch-none ${
            gasActive
              ? 'bg-[#c51d35]/85 border-[#fb7185] text-white'
              : 'bg-[#070b12]/65 border-[#c51d35]/60 text-[#f1f5f9]'
          }`}
        >
          <span className="text-xs font-bold tracking-wider">GAS</span>
          <span className="text-[10px] text-[#cbd5e1]">DRIVE</span>
        </button>
      </div>
    </div>
  );
};
