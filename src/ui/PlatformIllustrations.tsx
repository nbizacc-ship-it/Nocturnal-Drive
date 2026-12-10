import type { FC } from 'react';

export const PcIllustration: FC<{ active?: boolean }> = ({ active = false }) => (
  <svg
    viewBox="0 0 120 68"
    fill="none"
    aria-hidden="true"
    className="w-full h-11 sm:h-12"
  >
    {/* Widescreen display */}
    <rect
      x="18"
      y="6"
      width="84"
      height="42"
      rx="3"
      fill="#0d1421"
      stroke={active ? '#c51d35' : '#2a3a52'}
      strokeWidth="1.6"
    />
    <path
      d="M24 38L44 26L66 32L96 18"
      stroke={active ? '#e11d48' : '#506a8e'}
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <rect x="52" y="48" width="16" height="4" fill="#233247" />
    <rect x="42" y="52" width="36" height="2.5" rx="1" fill="#324663" />
    {/* Compact mechanical keyboard deck */}
    <rect
      x="24"
      y="57"
      width="56"
      height="8"
      rx="2"
      fill="#101826"
      stroke="#2b3c54"
      strokeWidth="1.2"
    />
    <rect x="30" y="59.5" width="5" height="3" rx="0.6" fill={active ? '#e11d48' : '#647d9f'} />
    <rect x="37" y="59.5" width="5" height="3" rx="0.6" fill="#475e7d" />
    <rect x="44" y="59.5" width="5" height="3" rx="0.6" fill="#475e7d" />
    <rect x="52" y="59.5" width="18" height="3" rx="0.6" fill="#324663" />
    {/* Mouse silhouette */}
    <rect
      x="85"
      y="56"
      width="11"
      height="9"
      rx="4"
      fill="#101826"
      stroke="#2b3c54"
      strokeWidth="1.2"
    />
  </svg>
);

export const PhoneIllustration: FC<{ active?: boolean }> = ({ active = false }) => (
  <svg
    viewBox="0 0 120 68"
    fill="none"
    aria-hidden="true"
    className="w-full h-11 sm:h-12"
  >
    {/* Landscape smartphone chassis */}
    <rect
      x="14"
      y="10"
      width="92"
      height="48"
      rx="8"
      fill="#0d1421"
      stroke={active ? '#c51d35' : '#2a3a52'}
      strokeWidth="1.7"
    />
    <rect x="19" y="14" width="82" height="40" rx="4" fill="#070c14" />
    {/* Left touch steering wheel */}
    <circle
      cx="34"
      cy="39"
      r="10"
      stroke={active ? '#e11d48' : '#587499'}
      strokeWidth="1.8"
    />
    <circle cx="34" cy="39" r="3" fill="#2a3a52" />
    <line x1="25" y1="39" x2="43" y2="39" stroke="#3c5270" strokeWidth="1.4" />
    {/* Horizon road hint */}
    <path d="M51 36L60 22L69 36" stroke="#2d415c" strokeWidth="1.3" strokeLinecap="round" />
    {/* Right accelerator & brake touch pedals */}
    <rect
      x="76"
      y="33"
      width="8"
      height="15"
      rx="1.5"
      fill="#162133"
      stroke="#3b506e"
      strokeWidth="1.2"
    />
    <rect
      x="87"
      y="29"
      width="9"
      height="19"
      rx="1.5"
      fill={active ? '#9f1239' : '#1b293d'}
      stroke={active ? '#e11d48' : '#4a648a'}
      strokeWidth="1.2"
    />
  </svg>
);

export const PlayStationIllustration: FC<{ active?: boolean }> = ({ active = false }) => (
  <svg
    viewBox="0 0 120 68"
    fill="none"
    aria-hidden="true"
    className="w-full h-11 sm:h-12"
  >
    {/* DualSense-inspired controller body */}
    <path
      d="M27 20C33 17 42 18 46 18H74C78 18 87 17 93 20C100 24 104 42 100 54C98 59 91 59 87 54L80 44H40L33 54C29 59 22 59 20 54C16 42 20 24 27 20Z"
      fill="#0d1421"
      stroke={active ? '#c51d35' : '#2a3a52'}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    {/* Touchpad */}
    <rect
      x="46"
      y="20"
      width="28"
      height="13"
      rx="2"
      fill="#080d16"
      stroke={active ? '#9f1239' : '#283952'}
      strokeWidth="1.2"
    />
    {/* Left D-pad */}
    <path
      d="M32 26V34M28 30H36"
      stroke="#6d86a8"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* Symmetric analog sticks */}
    <circle cx="46" cy="40" r="5" fill="#172233" stroke="#455c7c" strokeWidth="1.4" />
    <circle cx="74" cy="40" r="5" fill="#172233" stroke="#455c7c" strokeWidth="1.4" />
    {/* PlayStation-style geometric face action markers */}
    <circle cx="88" cy="25" r="1.8" stroke="#64b5f6" strokeWidth="1.2" />
    <circle cx="93" cy="30" r="1.8" stroke="#e57373" strokeWidth="1.2" />
    <circle cx="88" cy="35" r="1.8" stroke={active ? '#f43f5e' : '#7ea6d8'} strokeWidth="1.2" />
    <circle cx="83" cy="30" r="1.8" stroke="#c084fc" strokeWidth="1.2" />
  </svg>
);
