import { useEffect, useState, type FC } from 'react';
import { radioController } from '../audio/radioController';
import {
  formatKeyCodeLabel,
  formatPlayStationButtonLabel,
} from '../game/input/InputBindings';
import type { InputPlatform } from '../game/input/InputProfile';
import { useGameStore, type SettingsTab } from '../game/stateMachine';
import {
  PcIllustration,
  PhoneIllustration,
  PlayStationIllustration,
} from './PlatformIllustrations';
import { PWAInstallButton } from './PWAInstallButton';
import { isRunningInCapacitorNative } from './usePWAInstall';

interface TitleOverlayProps {
  onStart: () => void;
  onSelectPlatform: (platform: InputPlatform) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
}

type TitleStep = 'select' | 'confirm';

const PLATFORM_ORDER: InputPlatform[] = ['pc', 'phone', 'playstation'];

export const TitleOverlay: FC<TitleOverlayProps> = ({
  onStart,
  onSelectPlatform,
  onOpenSettings,
}) => {
  const settings = useGameStore((s) => s.settings);
  const radio = useGameStore((s) => s.radio);
  const connectedGamepad = useGameStore((s) => s.connectedGamepad);
  const gamepadNotice = useGameStore((s) => s.gamepadNotice);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const [step, setStep] = useState<TitleStep>(() =>
    isRunningInCapacitorNative() ||
    (settings.recommendedPlatform === 'phone' && settings.platform === 'phone')
      ? 'confirm'
      : 'select',
  );
  const [focusedIndex, setFocusedIndex] = useState<number>(() =>
    Math.max(0, PLATFORM_ORDER.indexOf(settings.platform)),
  );
  const [zipReady, setZipReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/nocturnal-asphalt-netlify.zip', { method: 'HEAD' })
      .then((res) => {
        if (!active) return;
        const type = res.headers.get('content-type') ?? '';
        if (res.ok && type.includes('zip')) {
          setZipReady(true);
        }
      })
      .catch(() => {
        // Ignore when zip archive is not hosted in this environment
      });
    return () => {
      active = false;
    };
  }, []);

  const choosePlatform = (platform: InputPlatform) => {
    onSelectPlatform(platform);
    setFocusedIndex(PLATFORM_ORDER.indexOf(platform));
    setStep('confirm');
  };

  useEffect(() => {
    const handleGamepadNav = (e: Event) => {
      const nav = (e as CustomEvent<{
        confirm: boolean;
        up: boolean;
        down: boolean;
        left: boolean;
        right: boolean;
      }>).detail;
      if (useGameStore.getState().settingsOpen) return;

      if (step === 'select') {
        if (nav.left) {
          setFocusedIndex((idx) => (idx + PLATFORM_ORDER.length - 1) % PLATFORM_ORDER.length);
        } else if (nav.right) {
          setFocusedIndex((idx) => (idx + 1) % PLATFORM_ORDER.length);
        } else if (nav.confirm) {
          const picked = PLATFORM_ORDER[focusedIndex] ?? 'pc';
          onSelectPlatform(picked);
          setStep('confirm');
        }
      } else if (nav.confirm) {
        onStart();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (useGameStore.getState().settingsOpen) return;
      if (step === 'select') {
        if (e.code === 'ArrowLeft') {
          setFocusedIndex((idx) => (idx + PLATFORM_ORDER.length - 1) % PLATFORM_ORDER.length);
        } else if (e.code === 'ArrowRight') {
          setFocusedIndex((idx) => (idx + 1) % PLATFORM_ORDER.length);
        } else if (e.code === 'Enter') {
          const activeTag = document.activeElement?.tagName;
          if (activeTag !== 'BUTTON' && activeTag !== 'A') {
            const picked = PLATFORM_ORDER[focusedIndex] ?? settings.platform;
            onSelectPlatform(picked);
            setStep('confirm');
          }
        }
      } else if (e.code === 'Enter') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'BUTTON' && activeTag !== 'A') {
          onStart();
        }
      }
    };

    window.addEventListener('nocturnal:gamepad-nav', handleGamepadNav);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('nocturnal:gamepad-nav', handleGamepadNav);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [step, focusedIndex, settings.platform, onSelectPlatform, onStart]);

  const kb = settings.keyboardBindings;
  const gp = settings.gamepadBindings;

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:p-6 md:p-8 overflow-y-auto"
      data-testid="title-overlay"
    >
      {/* Edge scrim preserves contrast while keeping hero coupe & wet tarmac visible */}
      <div
        className="fixed inset-y-0 left-0 w-[52rem] max-w-full pointer-events-none bg-gradient-to-r from-[#04070d]/92 via-[#04070d]/65 to-transparent"
        aria-hidden="true"
      />

      {/* Top/Left Foreground Section */}
      <div className="relative z-10 max-w-[44rem] pointer-events-auto">
        <div className="flex items-center gap-3 mb-2">
          <svg
            width="32"
            height="18"
            viewBox="0 0 36 20"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M2 14L7 7.5H20L27.5 11.5L34 13.5V16H2V14Z"
              stroke="#8ca3c4"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M27.5 13.5H33" stroke="#d91834" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M4 13.5H8.5" stroke="#d6e8ff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="text-[11px] tracking-[0.22em] uppercase text-[#8a9bb3] font-medium">
            MIDNIGHT RAIN. OPEN ROADS. PURE DRIVING.
          </span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#f1f5f9] leading-[0.94]">
          NOCTURNAL ASPHALT
        </h1>

        {gamepadNotice && (
          <p className="mt-2 text-xs text-[#9cb8e8]" role="status">
            {gamepadNotice}
          </p>
        )}

        {step === 'select' ? (
          <section className="mt-3.5" aria-labelledby="platform-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
              <h2
                id="platform-heading"
                className="font-display text-lg sm:text-xl font-semibold tracking-wider text-[#e2e8f0]"
              >
                HOW ARE YOU PLAYING?
              </h2>
              <span className="text-xs text-[#7c8ea6]">
                Detected:{' '}
                <strong className="text-[#cbd5e1] font-medium">
                  {settings.recommendedPlatform === 'pc'
                    ? 'PC / Desktop'
                    : settings.recommendedPlatform === 'phone'
                      ? 'Phone / Touch'
                      : 'PlayStation / Controller'}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {/* OPTION 1 — PC */}
              <button
                type="button"
                data-platform-card="pc"
                onClick={() => choosePlatform('pc')}
                className={`text-left p-3 sm:p-3.5 rounded-lg border transition-colors cursor-pointer bg-[#090e17]/88 hover:bg-[#101827] ${
                  focusedIndex === 0 || settings.platform === 'pc'
                    ? 'border-[#c51d35]'
                    : 'border-[#202d42]'
                }`}
              >
                <PcIllustration active={settings.platform === 'pc'} />
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#f1f5f9]">
                    PC / DESKTOP
                  </span>
                  {settings.recommendedPlatform === 'pc' && (
                    <span className="text-[11px] font-medium text-[#e11d48]">Recommended</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#94a3b8]">
                  Keyboard and mouse controls, plus controller plug-and-play.
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748b]">
                  W/S Throttle & Brake · A/D Steer · Space Handbrake
                </p>
              </button>

              {/* OPTION 2 — PHONE */}
              <button
                type="button"
                data-platform-card="phone"
                onClick={() => choosePlatform('phone')}
                className={`text-left p-3 sm:p-3.5 rounded-lg border transition-colors cursor-pointer bg-[#090e17]/88 hover:bg-[#101827] ${
                  focusedIndex === 1 || settings.platform === 'phone'
                    ? 'border-[#c51d35]'
                    : 'border-[#202d42]'
                }`}
              >
                <PhoneIllustration active={settings.platform === 'phone'} />
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#f1f5f9]">
                    PHONE / TOUCH
                  </span>
                  {settings.recommendedPlatform === 'phone' && (
                    <span className="text-[11px] font-medium text-[#e11d48]">Recommended</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#94a3b8]">
                  Optimized touchscreen driving with analog wheel & pedals.
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748b]">
                  Left Steering Wheel/Stick · Right Gas, Brake & HB
                </p>
              </button>

              {/* OPTION 3 — PLAYSTATION */}
              <button
                type="button"
                data-platform-card="playstation"
                onClick={() => choosePlatform('playstation')}
                className={`text-left p-3 sm:p-3.5 rounded-lg border transition-colors cursor-pointer bg-[#090e17]/88 hover:bg-[#101827] ${
                  focusedIndex === 2 || settings.platform === 'playstation'
                    ? 'border-[#c51d35]'
                    : 'border-[#202d42]'
                }`}
              >
                <PlayStationIllustration active={settings.platform === 'playstation'} />
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#f1f5f9]">
                    PLAYSTATION / CONTROLLER
                  </span>
                  {settings.recommendedPlatform === 'playstation' && (
                    <span className="text-[11px] font-medium text-[#e11d48]">Recommended</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#94a3b8]">
                  DualShock & DualSense analog triggers via Gamepad API.
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748b]">
                  Left Stick Steer · R2/L2 Pedals · Square/Triangle/Circle
                </p>
              </button>
            </div>
          </section>
        ) : (
          /* Step 2: Controls Confirmation & Customization */
          <section
            className="mt-5 max-w-xl bg-[#090e17]/90 border border-[#223047] rounded-lg p-5"
            data-testid="controls-confirm-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#192334] pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#7c8ea6]">
                  Selected Input Profile
                </p>
                <h2 className="font-display text-2xl font-bold text-[#f1f5f9]">
                  {settings.platform === 'pc'
                    ? 'PC / DESKTOP CONTROLS'
                    : settings.platform === 'phone'
                      ? 'PHONE / TOUCH CONTROLS'
                      : 'PLAYSTATION / CONTROLLER'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStep('select')}
                className="px-3 py-1.5 text-xs font-medium bg-[#121a28] hover:bg-[#1b273c] border border-[#25354c] text-[#cbd5e1] rounded cursor-pointer whitespace-nowrap"
              >
                Change Platform
              </button>
            </div>

            {settings.platform === 'pc' && (
              <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                <div className="flex justify-between text-[#94a3b8]">
                  <span>Accelerate</span>
                  <span className="font-mono-tabular text-[#e2e8f0]">
                    {formatKeyCodeLabel(kb.throttle)} / Up
                  </span>
                </div>
                <div className="flex justify-between text-[#94a3b8]">
                  <span>Brake / Reverse</span>
                  <span className="font-mono-tabular text-[#e2e8f0]">
                    {formatKeyCodeLabel(kb.brake)} / Down
                  </span>
                </div>
                <div className="flex justify-between text-[#94a3b8]">
                  <span>Steering</span>
                  <span className="font-mono-tabular text-[#e2e8f0]">
                    {formatKeyCodeLabel(kb.steerLeft)} / {formatKeyCodeLabel(kb.steerRight)}
                  </span>
                </div>
                <div className="flex justify-between text-[#94a3b8]">
                  <span>Handbrake</span>
                  <span className="font-mono-tabular text-[#e2e8f0]">
                    {formatKeyCodeLabel(kb.handbrake)}
                  </span>
                </div>
                <div className="flex justify-between text-[#94a3b8]">
                  <span>Camera</span>
                  <span className="font-mono-tabular text-[#e2e8f0]">
                    {formatKeyCodeLabel(kb.camera)}
                  </span>
                </div>
                <div className="flex justify-between text-[#94a3b8]">
                  <span>Reset / Pause</span>
                  <span className="font-mono-tabular text-[#e2e8f0]">
                    {formatKeyCodeLabel(kb.reset)} / {formatKeyCodeLabel(kb.pause)}
                  </span>
                </div>
              </div>
            )}

            {settings.platform === 'phone' && (
              <div className="mt-4 space-y-3 text-xs text-[#cbd5e1]">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[#7c8ea6] uppercase tracking-wider text-[11px]">Left Side</p>
                    <p className="mt-1">
                      Smooth continuous{' '}
                      {settings.touchSteeringStyle === 'wheel' ? 'Steering Wheel' : 'Analog Joystick'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7c8ea6] uppercase tracking-wider text-[11px]">Right Side</p>
                    <p className="mt-1">Accelerator, Brake / Reverse & Handbrake pedals</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[#94a3b8]">Touch Steering Type</span>
                  <div className="flex items-center gap-1.5">
                    {(['wheel', 'joystick'] as const).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateSettings({ touchSteeringStyle: style })}
                        className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                          settings.touchSteeringStyle === style
                            ? 'bg-[#213554] border-[#3b5d8f] text-white'
                            : 'bg-[#101826] border-[#223044] text-[#94a3b8]'
                        }`}
                      >
                        {style === 'wheel' ? 'Steering Wheel' : 'Analog Joystick'}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-[#7c8ea6]">
                  Landscape orientation is recommended while driving; portrait remains playable.
                </p>
              </div>
            )}

            {settings.platform === 'playstation' && (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-[#94a3b8]">
                  Controller status:{' '}
                  <strong className="text-[#e2e8f0] font-medium">
                    {connectedGamepad
                      ? `${connectedGamepad.id} (${connectedGamepad.mapping})`
                      : 'Waiting for controller — connect via USB/Bluetooth and press any button'}
                  </strong>
                </p>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                  <div className="flex justify-between text-[#94a3b8]">
                    <span>Steering</span>
                    <span className="text-[#e2e8f0]">Left Stick</span>
                  </div>
                  <div className="flex justify-between text-[#94a3b8]">
                    <span>Accelerate / Brake</span>
                    <span className="text-[#e2e8f0]">
                      {formatPlayStationButtonLabel(gp.accelerateButton)} /{' '}
                      {formatPlayStationButtonLabel(gp.brakeButton)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#94a3b8]">
                    <span>Handbrake / Camera</span>
                    <span className="text-[#e2e8f0]">
                      {formatPlayStationButtonLabel(gp.handbrakeButton)} /{' '}
                      {formatPlayStationButtonLabel(gp.cameraButton)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#94a3b8]">
                    <span>Reset / Pause</span>
                    <span className="text-[#e2e8f0]">
                      {formatPlayStationButtonLabel(gp.resetButton)} /{' '}
                      {formatPlayStationButtonLabel(gp.pauseButton)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStart();
                }}
                className="px-6 py-3 bg-[#c51d35] hover:bg-[#dc2640] text-white text-sm font-semibold tracking-wide rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                ENTER DRIVE
              </button>

              <button
                type="button"
                onClick={() => onOpenSettings('controls')}
                className="px-4 py-3 bg-[#101826] hover:bg-[#182336] border border-[#243247] text-[#cbd5e1] text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Customize Controls
              </button>
            </div>
          </section>
        )}

        {/* In-Car Stereo: Real YouTube Liked Mix Account Integration */}
        <section
          className="mt-3.5 max-w-xl bg-[#090e17]/88 border border-[#202d42] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
          data-testid="title-radio-card"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#94a3b8]">
              In-Car Stereo · YouTube Music Liked Mix
            </p>
            {radio.authStatus === 'connected' && radio.userName ? (
              <p className="mt-0.5 text-xs text-[#e2e8f0] truncate">
                <strong className="font-medium">{radio.userName}</strong>
                {' · '}
                <span className="text-[#fbbf24] font-mono-tabular">
                  {radio.tracks.length > 0
                    ? `${radio.tracks.length} liked tracks ready`
                    : 'No playable liked tracks found'}
                </span>
              </p>
            ) : radio.authStatus === 'loading-tracks' ? (
              <p className="mt-0.5 text-xs text-[#fbbf24] truncate">
                Loading your YouTube Liked Music playlist…
              </p>
            ) : radio.authStatus === 'needs-token' && radio.userName ? (
              <p className="mt-0.5 text-xs text-[#cbd5e1] truncate">
                Signed in as {radio.userName} — reconnect to load your Liked playlist.
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-[#94a3b8]">
                Sign in with Google to play your Liked Music playlist in-car (no FM static).
              </p>
            )}
            {radio.error && (
              <p className="mt-1 text-[11px] text-[#fb7185]">{radio.error}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {radio.authStatus !== 'connected' && radio.authStatus !== 'loading-tracks' && (
              <button
                type="button"
                disabled={radio.authStatus === 'signing-in'}
                onClick={() => void radioController.signInAndLoad()}
                className="px-3 py-1.5 bg-white hover:bg-[#f1f5f9] disabled:opacity-60 text-[#0f172a] text-xs font-semibold rounded flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>
                  {radio.authStatus === 'signing-in'
                    ? 'Connecting...'
                    : radio.userName
                      ? 'Reconnect Google'
                      : 'Sign in with Google'}
                </span>
              </button>
            )}
            {radio.userName && (
              <button
                type="button"
                onClick={() => void radioController.signOut()}
                className="px-2.5 py-1.5 bg-[#111927] hover:bg-[#1a263b] border border-[#243247] text-[#cbd5e1] text-xs font-medium rounded cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign out
              </button>
            )}
          </div>
        </section>

        {/* Secondary Front-End Links */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSettings('graphics')}
            className="px-3.5 py-2 bg-[#0d1420]/90 hover:bg-[#152033] border border-[#223047] text-[#cbd5e1] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Settings ({settings.quality.toUpperCase()})
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings('compatibility')}
            className="px-3.5 py-2 bg-[#0d1420]/90 hover:bg-[#152033] border border-[#223047] text-[#cbd5e1] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Compatibility Check
          </button>

          <a
            href="?asset-preview=1"
            className="px-3.5 py-2 bg-[#0d1420]/90 hover:bg-[#152033] border border-[#223047] text-[#94a3b8] hover:text-[#e2e8f0] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Asset Gallery
          </a>

          <PWAInstallButton />

          {zipReady && (
            <a
              href="/nocturnal-asphalt-netlify.zip"
              download="nocturnal-asphalt-netlify.zip"
              className="px-3.5 py-2 bg-[#0d1420]/90 hover:bg-[#152033] border border-[#2d4566] text-[#cbd5e1] hover:text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Download Netlify Zip
            </a>
          )}
        </div>
      </div>

      {/* Quiet bottom control legend */}
      <div className="relative z-10 mt-4 text-xs text-[#cbd5e1] tracking-wide flex flex-wrap items-center gap-x-2.5 gap-y-1 bg-[#05080d]/72 px-3.5 py-2 rounded w-fit">
        {settings.platform === 'playstation' ? (
          <>
            <span>Left Stick Steer</span>
            <span aria-hidden="true">·</span>
            <span>R2 Accelerate</span>
            <span aria-hidden="true">·</span>
            <span>L2 Brake</span>
            <span aria-hidden="true">·</span>
            <span>Square Handbrake</span>
            <span aria-hidden="true">·</span>
            <span>Triangle Camera</span>
            <span aria-hidden="true">·</span>
            <span>Circle Reset</span>
            <span aria-hidden="true">·</span>
            <span>Options Pause</span>
          </>
        ) : settings.platform === 'phone' ? (
          <>
            <span>Left Wheel Steer</span>
            <span aria-hidden="true">·</span>
            <span>Right GAS / BRAKE Pedals</span>
            <span aria-hidden="true">·</span>
            <span>HB Handbrake</span>
            <span aria-hidden="true">·</span>
            <span>Top-Right Camera & Pause</span>
          </>
        ) : (
          <>
            <span>W / Up Accelerate</span>
            <span aria-hidden="true">·</span>
            <span>S / Down Brake & Reverse</span>
            <span aria-hidden="true">·</span>
            <span>A / D Steer</span>
            <span aria-hidden="true">·</span>
            <span>Space Handbrake</span>
            <span aria-hidden="true">·</span>
            <span>C Camera</span>
            <span aria-hidden="true">·</span>
            <span>R Reset</span>
            <span aria-hidden="true">·</span>
            <span>Esc Pause</span>
          </>
        )}
      </div>
    </div>
  );
};
