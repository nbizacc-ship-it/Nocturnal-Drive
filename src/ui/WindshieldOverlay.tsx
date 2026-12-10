import type { FC } from 'react';
import { useGameStore } from '../game/stateMachine';

interface DropletSpec {
  cx: number;
  cy: number;
  r: number;
  streak: number;
  phaseOffset: number;
}

// Peripheral rain beads around the upper and outer hood-cam windshield edges
// keeping the center road horizon completely unobstructed.
const PERIPHERAL_DROPLETS: DropletSpec[] = [
  { cx: 52, cy: 62, r: 2.3, streak: 9, phaseOffset: 0.1 },
  { cx: 98, cy: 118, r: 1.9, streak: 7, phaseOffset: 0.3 },
  { cx: 145, cy: 48, r: 2.6, streak: 12, phaseOffset: 0.5 },
  { cx: 188, cy: 152, r: 1.7, streak: 6, phaseOffset: 0.7 },
  { cx: 240, cy: 84, r: 2.1, streak: 8, phaseOffset: 0.2 },
  { cx: 310, cy: 36, r: 1.9, streak: 7, phaseOffset: 0.6 },
  { cx: 410, cy: 52, r: 1.6, streak: 6, phaseOffset: 0.4 },
  { cx: 615, cy: 28, r: 1.8, streak: 7, phaseOffset: 0.8 },
  { cx: 825, cy: 32, r: 1.9, streak: 7, phaseOffset: 0.15 },
  { cx: 1030, cy: 48, r: 2.1, streak: 8, phaseOffset: 0.45 },
  { cx: 1140, cy: 76, r: 2.4, streak: 10, phaseOffset: 0.25 },
  { cx: 1235, cy: 122, r: 1.8, streak: 7, phaseOffset: 0.75 },
  { cx: 1300, cy: 58, r: 2.5, streak: 11, phaseOffset: 0.55 },
  { cx: 1365, cy: 168, r: 2.1, streak: 8, phaseOffset: 0.35 },
  { cx: 1392, cy: 96, r: 2.0, streak: 8, phaseOffset: 0.85 },
  { cx: 74, cy: 280, r: 2.2, streak: 9, phaseOffset: 0.22 },
  { cx: 112, cy: 380, r: 1.9, streak: 7, phaseOffset: 0.62 },
  { cx: 62, cy: 510, r: 2.3, streak: 10, phaseOffset: 0.42 },
  { cx: 1378, cy: 310, r: 2.2, streak: 9, phaseOffset: 0.18 },
  { cx: 1330, cy: 430, r: 1.8, streak: 7, phaseOffset: 0.72 },
  { cx: 1384, cy: 545, r: 2.4, streak: 11, phaseOffset: 0.52 },
];

export const WindshieldOverlay: FC = () => {
  const cameraMode = useGameStore((s) => s.settings.cameraMode);
  const rainIntensity = useGameStore((s) => s.settings.rainIntensity);
  const windshieldWipers = useGameStore((s) => s.settings.windshieldWipers);
  const speedKmh = useGameStore((s) => s.hud.speedKmh);

  if (cameraMode !== 'hood' || rainIntensity <= 0.1) {
    return null;
  }

  const speedStretch = 1 + Math.min(1.6, speedKmh / 95);
  const visibleCount = Math.max(5, Math.round(PERIPHERAL_DROPLETS.length * rainIntensity));
  const droplets = PERIPHERAL_DROPLETS.slice(0, visibleCount);
  const sweepPeriod = Math.max(0.85, 2.35 - rainIntensity * 1.15).toFixed(2);
  const dripDur = Math.max(1.2, 3.2 - speedKmh * 0.012).toFixed(2);

  return (
    <div
      className="fixed inset-0 z-[5] pointer-events-none select-none overflow-hidden"
      data-testid="windshield-overlay"
      aria-hidden="true"
    >
      <svg className="w-full h-full" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <radialGradient id="drop-glint" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="rgba(224, 240, 255, 0.58)" />
            <stop offset="55%" stopColor="rgba(140, 178, 225, 0.22)" />
            <stop offset="100%" stopColor="rgba(10, 18, 30, 0.08)" />
          </radialGradient>
        </defs>

        {droplets.map((d, idx) => (
          <g key={idx} opacity={0.48 + rainIntensity * 0.42}>
            <ellipse
              cx={d.cx}
              cy={d.cy}
              rx={d.r}
              ry={(d.r + d.streak * 0.38) * speedStretch}
              fill="url(#drop-glint)"
              stroke="rgba(195, 222, 255, 0.28)"
              strokeWidth="0.65"
            >
              <animate
                attributeName="cy"
                values={`${d.cy};${d.cy - 18 * speedStretch};${d.cy}`}
                dur={`${dripDur}s`}
                begin={`${(d.phaseOffset * 1.4).toFixed(2)}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0.85;0.25;0.85"
                dur={`${sweepPeriod}s`}
                begin={`${(d.phaseOffset * 0.6).toFixed(2)}s`}
                repeatCount="indefinite"
              />
            </ellipse>
          </g>
        ))}

        {windshieldWipers && (
          <g opacity="0.66">
            {/* Driver-side articulated wiper blade */}
            <g transform="translate(460, 915)">
              <g>
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values="-76 0 0; 14 0 0; -76 0 0"
                  keyTimes="0; 0.45; 1"
                  dur={`${sweepPeriod}s`}
                  repeatCount="indefinite"
                />
                <rect x="-6" y="-430" width="9" height="430" rx="3.5" fill="#06090f" />
                <rect x="-2" y="-426" width="2.5" height="400" rx="1" fill="#334155" />
                <rect x="-7" y="-432" width="11" height="190" rx="3" fill="#0b111c" />
              </g>
            </g>

            {/* Passenger-side articulated wiper blade */}
            <g transform="translate(1010, 915)">
              <g>
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values="-74 0 0; 12 0 0; -74 0 0"
                  keyTimes="0; 0.45; 1"
                  dur={`${sweepPeriod}s`}
                  repeatCount="indefinite"
                />
                <rect x="-6" y="-398" width="9" height="398" rx="3.5" fill="#06090f" />
                <rect x="-2" y="-394" width="2.5" height="368" rx="1" fill="#334155" />
                <rect x="-7" y="-400" width="11" height="175" rx="3" fill="#0b111c" />
              </g>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
};
