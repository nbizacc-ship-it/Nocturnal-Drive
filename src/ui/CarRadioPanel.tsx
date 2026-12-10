import type { FC } from 'react';
import {
  Pause,
  Play,
  Power,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { radioController } from '../audio/radioController';
import { useGameStore } from '../game/stateMachine';

/**
 * Analog dashboard car stereo faceplate powered strictly by the driver's
 * signed-in YouTube Liked Music playlist (no FM bands or static).
 */
export const CarRadioPanel: FC = () => {
  const radio = useGameStore((s) => s.radio);
  const settings = useGameStore((s) => s.settings);

  const isPhone = settings.platform === 'phone';
  const track = radio.tracks[radio.currentIndex] ?? null;
  const hasTracks = radio.tracks.length > 0;
  const isPlaying = radio.playbackState === 'playing';
  const isBusy =
    radio.authStatus === 'signing-in' ||
    radio.authStatus === 'loading-tracks' ||
    radio.playbackState === 'loading' ||
    radio.playbackState === 'buffering';

  const statusLine = (() => {
    if (!radio.powerOn) return 'Deck Off · Liked Mix Ready';
    if (radio.authStatus === 'signing-in') return 'Signing in with Google…';
    if (radio.authStatus === 'loading-tracks') return 'Loading Liked Playlist…';
    if (radio.error) return radio.error;
    if (radio.authStatus === 'needs-token') return 'Reconnect Google to play Liked Mix';
    if (radio.authStatus === 'signed-out') return 'Sign in to spin YouTube Liked Mix';
    if (!hasTracks) return 'No playable liked tracks found';
    if (radio.playbackState === 'buffering' || radio.playbackState === 'loading') {
      return `Cueing · ${track?.artist ?? 'YouTube Music'}`;
    }
    return track?.artist ?? 'YouTube Music';
  })();

  const headlineText = (() => {
    if (!radio.powerOn) return 'STEREO STANDBY';
    if (track) return track.title;
    if (radio.userName) return `${radio.userName} · Liked Mix`;
    return 'LIKED MUSIC DECK';
  })();

  const positionClass = isPhone
    ? 'fixed z-10 pointer-events-auto portrait:bottom-[8.5rem] portrait:left-3.5 portrait:right-3.5 landscape:bottom-[max(0.875rem,env(safe-area-inset-bottom))] landscape:left-[47%] landscape:-translate-x-1/2 landscape:w-64 sm:landscape:w-72'
    : 'fixed bottom-7 right-7 z-10 w-[21.5rem] pointer-events-auto';

  const btnSizeClass = isPhone ? 'w-11 h-11' : 'w-8 h-8';

  return (
    <section
      aria-label="In-car YouTube Liked Music stereo"
      data-testid="car-radio-panel"
      className={`${positionClass} bg-[#0b1019]/95 border border-[#1e293b] rounded-md shadow-xl ${
        isPhone ? 'px-2.5 py-2' : 'px-3.5 py-3'
      }`}
    >
      {/* Top Row: Brushed Faceplate Title + Recessed OLED Track Readout */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          tabIndex={-1}
          aria-label={radio.powerOn ? 'Turn car stereo off' : 'Turn car stereo on'}
          title={radio.powerOn ? 'Stereo Power Off' : 'Stereo Power On'}
          onClick={(e) => {
            e.currentTarget.blur();
            void radioController.togglePower();
          }}
          className={`${btnSizeClass} shrink-0 flex items-center justify-center rounded border transition-colors cursor-pointer ${
            radio.powerOn
              ? 'bg-[#c51d35]/20 border-[#c51d35] text-[#fb7185]'
              : 'bg-[#070b12] border-[#243247] text-[#64748b] hover:text-[#cbd5e1]'
          }`}
        >
          <Power className="w-4 h-4" />
        </button>

        {/* Recessed OLED Segment Screen */}
        <div className="min-w-0 flex-1 bg-[#05080f] border border-[#182233] rounded px-2.5 py-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] tracking-[0.14em] uppercase text-[#7c8ea6]">
            <span className="truncate">Liked Mix</span>
            <span className="font-mono-tabular text-[#fbbf24] shrink-0">
              {hasTracks
                ? `${radio.currentIndex + 1}/${radio.tracks.length}${
                    track?.durationLabel && track.durationLabel !== '--:--'
                      ? ` · ${track.durationLabel}`
                      : ''
                  }`
                : isBusy
                  ? 'SYNC'
                  : 'READY'}
            </span>
          </div>
          <p
            className={`mt-0.5 text-xs font-medium truncate ${
              radio.powerOn ? 'text-[#f8fafc]' : 'text-[#64748b]'
            }`}
            title={headlineText}
          >
            {headlineText}
          </p>
          <p
            className={`text-[11px] truncate ${
              radio.error ? 'text-[#fb7185]' : 'text-[#94a3b8]'
            }`}
            title={statusLine}
          >
            {statusLine}
          </p>
        </div>

        {/* Inline Google Sign-In trigger when unauthenticated or token expired */}
        {(radio.authStatus === 'signed-out' || radio.authStatus === 'needs-token') && (
          <button
            type="button"
            tabIndex={-1}
            disabled={isBusy}
            onClick={(e) => {
              e.currentTarget.blur();
              void radioController.signInAndLoad();
            }}
            className={`${
              isPhone ? 'h-11 px-3' : 'h-9 px-2.5'
            } shrink-0 bg-[#f8fafc] hover:bg-[#e2e8f0] disabled:opacity-60 text-[#0f172a] text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap`}
          >
            {radio.authStatus === 'needs-token' ? 'Reconnect' : 'Sign in'}
          </button>
        )}
      </div>

      {/* Bottom Row: Analog Deck Transport Buttons + Rotary Volume Control */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            disabled={!hasTracks}
            aria-label="Previous liked track"
            title="Previous Track"
            onClick={(e) => {
              e.currentTarget.blur();
              void radioController.prevTrack();
            }}
            className={`${btnSizeClass} flex items-center justify-center rounded bg-[#101826] hover:bg-[#182438] disabled:opacity-40 border border-[#223047] text-[#e2e8f0] transition-colors cursor-pointer`}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            disabled={!hasTracks}
            aria-label={isPlaying ? 'Pause stereo track' : 'Play stereo track'}
            title={isPlaying ? 'Pause' : 'Play'}
            onClick={(e) => {
              e.currentTarget.blur();
              void radioController.togglePlayPause();
            }}
            className={`${btnSizeClass} flex items-center justify-center rounded border transition-colors cursor-pointer disabled:opacity-40 ${
              isPlaying && radio.powerOn
                ? 'bg-[#c51d35] border-[#dc2640] text-white'
                : 'bg-[#121c2d] hover:bg-[#1a273d] border-[#2a3b55] text-[#f1f5f9]'
            }`}
          >
            {isPlaying && radio.powerOn ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            disabled={!hasTracks}
            aria-label="Next liked track"
            title="Next Track"
            onClick={(e) => {
              e.currentTarget.blur();
              void radioController.nextTrack();
            }}
            className={`${btnSizeClass} flex items-center justify-center rounded bg-[#101826] hover:bg-[#182438] disabled:opacity-40 border border-[#223047] text-[#e2e8f0] transition-colors cursor-pointer`}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            disabled={!hasTracks}
            aria-label={radio.shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={radio.shuffle}
            title="Shuffle Liked Mix"
            onClick={(e) => {
              e.currentTarget.blur();
              radioController.toggleShuffle();
            }}
            className={`${btnSizeClass} flex items-center justify-center rounded border transition-colors cursor-pointer disabled:opacity-40 ${
              radio.shuffle
                ? 'bg-[#1e3150] border-[#3b5d8f] text-[#93c5fd]'
                : 'bg-[#101826] hover:bg-[#182438] border-[#223047] text-[#94a3b8]'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Analog Volume Dial Slider */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
          <Volume2 className="w-3.5 h-3.5 text-[#7c8ea6] shrink-0" aria-hidden="true" />
          <input
            type="range"
            aria-label="Car radio volume"
            min={0}
            max={100}
            step={2}
            value={settings.radioVolume}
            onChange={(e) => radioController.setVolume(Number(e.target.value))}
            className={`${
              isPhone ? 'w-20' : 'w-24'
            } accent-[#c51d35] cursor-pointer`}
          />
          <span className="font-mono-tabular text-[11px] text-[#cbd5e1] w-7 text-right shrink-0">
            {settings.radioVolume}%
          </span>
        </div>
      </div>
    </section>
  );
};
