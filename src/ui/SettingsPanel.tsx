import { useEffect, useState, type FC } from 'react';
import {
  QUALITY_PROFILES,
  type CameraMode,
  type QualityPreset,
} from '../game/config';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEYBOARD_BINDINGS,
  formatKeyCodeLabel,
  formatPlayStationButtonLabel,
} from '../game/input/InputBindings';
import type {
  GamepadBindings,
  InputPlatform,
  KeyboardBindings,
} from '../game/input/InputProfile';
import { radioController } from '../audio/radioController';
import { useGameStore, type SettingsTab } from '../game/stateMachine';

interface SettingsPanelProps {
  onClose: () => void;
  onChangeQuality: (preset: QualityPreset) => void;
  onChangeCamera: (mode: CameraMode) => void;
  onChangePlatform: (platform: InputPlatform) => void;
  onSyncInputSettings: () => void;
  onSuspendKeyboardCapture: (suspended: boolean) => void;
}

const QUALITY_OPTIONS: QualityPreset[] = ['low', 'medium', 'high', 'ultra'];

const KEYBOARD_ACTION_LABELS: Array<{ key: keyof KeyboardBindings; label: string }> = [
  { key: 'throttle', label: 'Accelerate' },
  { key: 'brake', label: 'Brake / Reverse' },
  { key: 'steerLeft', label: 'Steer Left' },
  { key: 'steerRight', label: 'Steer Right' },
  { key: 'handbrake', label: 'Handbrake' },
  { key: 'camera', label: 'Camera' },
  { key: 'reset', label: 'Reset' },
  { key: 'pause', label: 'Pause' },
];

const GAMEPAD_ACTION_LABELS: Array<{
  key: keyof Omit<GamepadBindings, 'steerAxis'>;
  label: string;
}> = [
  { key: 'accelerateButton', label: 'Accelerate' },
  { key: 'brakeButton', label: 'Brake / Reverse' },
  { key: 'handbrakeButton', label: 'Handbrake' },
  { key: 'cameraButton', label: 'Camera' },
  { key: 'resetButton', label: 'Reset' },
  { key: 'pauseButton', label: 'Pause' },
];

export const SettingsPanel: FC<SettingsPanelProps> = ({
  onClose,
  onChangeQuality,
  onChangeCamera,
  onChangePlatform,
  onSyncInputSettings,
  onSuspendKeyboardCapture,
}) => {
  const settings = useGameStore((s) => s.settings);
  const settingsTab = useGameStore((s) => s.settingsTab);
  const setSettingsTab = useGameStore((s) => s.setSettingsTab);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const connectedGamepad = useGameStore((s) => s.connectedGamepad);
  const calibration = useGameStore((s) => s.calibrationSample);
  const caps = useGameStore((s) => s.hardwareCapabilities);
  const frameStats = useGameStore((s) => s.frameStats);

  const [listeningKey, setListeningKey] = useState<keyof KeyboardBindings | null>(null);
  const [listeningGp, setListeningGp] = useState<
    keyof Omit<GamepadBindings, 'steerAxis'> | null
  >(null);

  useEffect(() => {
    onSuspendKeyboardCapture(listeningKey !== null);
    return () => onSuspendKeyboardCapture(false);
  }, [listeningKey, onSuspendKeyboardCapture]);

  useEffect(() => {
    if (!listeningKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape' || listeningKey === 'pause') {
        updateSettings({
          keyboardBindings: {
            ...settings.keyboardBindings,
            [listeningKey]: e.code,
          },
        });
        onSyncInputSettings();
      }
      setListeningKey(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listeningKey, settings.keyboardBindings, updateSettings, onSyncInputSettings]);

  useEffect(() => {
    if (!listeningGp) return;
    if (calibration.firstPressedButton !== null) {
      updateSettings({
        gamepadBindings: {
          ...settings.gamepadBindings,
          [listeningGp]: calibration.firstPressedButton,
        },
      });
      onSyncInputSettings();
      setListeningGp(null);
    }
  }, [listeningGp, calibration.firstPressedButton, settings.gamepadBindings, updateSettings, onSyncInputSettings]);

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'graphics', label: 'Graphics' },
    { id: 'controls', label: 'Platform & Controls' },
    { id: 'compatibility', label: 'Compatibility' },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#04070c]/82 p-2.5 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      data-testid="settings-modal"
    >
      <div className="w-full max-w-xl max-h-[92vh] flex flex-col bg-[#0b1019] border border-[#1f2c40] rounded-lg shadow-2xl overflow-hidden">
        {/* Header + Tabs */}
        <div className="px-4 sm:px-6 pt-3.5 sm:pt-5 pb-3 sm:pb-4 border-b border-[#192334] shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#7c8ea6]">Configuration</p>
              <h2 id="settings-title" className="font-display text-xl sm:text-2xl font-bold text-[#f1f5f9]">
                Settings & Diagnostics
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium bg-[#121a28] hover:bg-[#1a2538] border border-[#243247] text-[#cbd5e1] rounded cursor-pointer whitespace-nowrap shrink-0"
            >
              Close
            </button>
          </div>

          <div className="mt-3 sm:mt-4 flex items-center gap-1 p-1 bg-[#070b12] border border-[#1a2436] rounded-md overflow-x-auto">
            {tabs.map((tab) => {
              const active = settingsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-settings-tab={tab.id}
                  onClick={() => setSettingsTab(tab.id)}
                  className={`flex-1 py-2 px-2.5 sm:px-3 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1a2538] text-[#f1f5f9]'
                      : 'text-[#8a9bb3] hover:text-[#e2e8f0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {settingsTab === 'graphics' && (
            <>
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]">
                    Graphics Profile
                  </span>
                  {caps && (
                    <span className="text-[11px] text-[#7c8ea6]">
                      Hardware recommended: {QUALITY_PROFILES[caps.recommendedQuality].label}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {QUALITY_OPTIONS.map((preset) => {
                    const active = settings.quality === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onChangeQuality(preset)}
                        className={`py-2 px-2 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#c51d35] border-[#c51d35] text-white'
                            : 'bg-[#111826] border-[#223044] text-[#cbd5e1] hover:bg-[#172133]'
                        }`}
                      >
                        {QUALITY_PROFILES[preset].label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-[#64748b]">
                  Graphics fidelity scales independently from your selected input platform.
                </p>
              </div>

              <div>
                <span className="block text-xs font-medium uppercase tracking-wider text-[#94a3b8] mb-2">
                  Camera Mode
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['chase', 'hood', 'orbit'] as CameraMode[]).map((mode) => {
                    const active = settings.cameraMode === mode;
                    const label =
                      mode === 'chase' ? 'Low Chase' : mode === 'hood' ? 'Hood' : 'Orbit';
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeCamera(mode)}
                        className={`py-2 px-3 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#213554] border-[#3b5d8f] text-[#f1f5f9]'
                            : 'bg-[#111826] border-[#223044] text-[#cbd5e1] hover:bg-[#172133]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="rain-intensity-slider"
                    className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]"
                  >
                    Rain Intensity
                  </label>
                  <span className="font-mono-tabular text-xs text-[#cbd5e1]">
                    {Math.round(settings.rainIntensity * 100)}%
                  </span>
                </div>
                <input
                  id="rain-intensity-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(settings.rainIntensity * 100)}
                  onChange={(e) =>
                    updateSettings({ rainIntensity: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[#c51d35] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="car-audio-slider"
                      className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]"
                    >
                      Engine & Rain Audio
                    </label>
                    <span className="font-mono-tabular text-xs text-[#cbd5e1]">
                      {settings.carAudioVolume}%
                    </span>
                  </div>
                  <input
                    id="car-audio-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={settings.carAudioVolume}
                    onChange={(e) =>
                      updateSettings({ carAudioVolume: Number(e.target.value) })
                    }
                    className="w-full accent-[#c51d35] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="car-radio-vol-slider"
                      className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]"
                    >
                      Car Radio Volume
                    </label>
                    <span className="font-mono-tabular text-xs text-[#cbd5e1]">
                      {settings.radioVolume}%
                    </span>
                  </div>
                  <input
                    id="car-radio-vol-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={settings.radioVolume}
                    onChange={(e) => radioController.setVolume(Number(e.target.value))}
                    className="w-full accent-[#c51d35] cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span className="text-sm text-[#cbd5e1]">Engine & Storm Sound Effects</span>
                  <input
                    type="checkbox"
                    checked={settings.audioEnabled}
                    onChange={(e) => updateSettings({ audioEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#c51d35] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span className="text-sm text-[#cbd5e1]">Hood Windshield Wipers</span>
                  <input
                    type="checkbox"
                    checked={settings.windshieldWipers}
                    onChange={(e) => updateSettings({ windshieldWipers: e.target.checked })}
                    className="w-4 h-4 accent-[#c51d35] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span className="text-sm text-[#cbd5e1]">Speed Camera Micro-Shake</span>
                  <input
                    type="checkbox"
                    checked={settings.cameraShake}
                    onChange={(e) => updateSettings({ cameraShake: e.target.checked })}
                    className="w-4 h-4 accent-[#c51d35] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <span className="text-sm text-[#cbd5e1]">Show Minimal Speed Readout</span>
                  <input
                    type="checkbox"
                    checked={settings.showSpeedometer}
                    onChange={(e) => updateSettings({ showSpeedometer: e.target.checked })}
                    className="w-4 h-4 accent-[#c51d35] cursor-pointer"
                  />
                </label>
              </div>
            </>
          )}

          {settingsTab === 'controls' && (
            <>
              <div>
                <span className="block text-xs font-medium uppercase tracking-wider text-[#94a3b8] mb-2">
                  Input Platform Profile
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'pc', label: 'PC / Desktop' },
                      { id: 'phone', label: 'Phone / Touch' },
                      { id: 'playstation', label: 'PlayStation' },
                    ] as const
                  ).map((item) => {
                    const active = settings.platform === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangePlatform(item.id)}
                        className={`py-2 px-2 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#c51d35] border-[#c51d35] text-white'
                            : 'bg-[#111826] border-[#223044] text-[#cbd5e1] hover:bg-[#172133]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Touch Steering Style & Sensitivity */}
              <div className="space-y-4 pt-2 border-t border-[#192334]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]">
                    Touch Steering Layout
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['wheel', 'joystick'] as const).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateSettings({ touchSteeringStyle: style })}
                        className={`px-3 py-1.5 text-xs rounded border cursor-pointer ${
                          settings.touchSteeringStyle === style
                            ? 'bg-[#213554] border-[#3b5d8f] text-white'
                            : 'bg-[#111826] border-[#223044] text-[#94a3b8]'
                        }`}
                      >
                        {style === 'wheel' ? 'Steering Wheel' : 'Joystick'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="touch-sens-slider"
                      className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]"
                    >
                      Touch Steering Sensitivity
                    </label>
                    <span className="font-mono-tabular text-xs text-[#cbd5e1]">
                      {settings.steeringSensitivity.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="touch-sens-slider"
                    type="range"
                    min={50}
                    max={180}
                    step={5}
                    value={Math.round(settings.steeringSensitivity * 100)}
                    onChange={(e) => {
                      updateSettings({ steeringSensitivity: Number(e.target.value) / 100 });
                      onSyncInputSettings();
                    }}
                    className="w-full accent-[#c51d35] cursor-pointer"
                  />
                </div>
              </div>

              {/* Controller Deadzone, Sensitivity & Live Calibration */}
              <div className="space-y-3.5 pt-3 border-t border-[#192334]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]">
                    Controller Calibration
                  </span>
                  <span className="text-xs text-[#cbd5e1] truncate max-w-[260px]">
                    {connectedGamepad ? connectedGamepad.id : 'No controller detected'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="gp-deadzone" className="text-[#94a3b8]">
                        Stick Deadzone
                      </label>
                      <span className="font-mono-tabular text-[#cbd5e1]">
                        {Math.round(settings.gamepadDeadzone * 100)}%
                      </span>
                    </div>
                    <input
                      id="gp-deadzone"
                      type="range"
                      min={3}
                      max={30}
                      step={1}
                      value={Math.round(settings.gamepadDeadzone * 100)}
                      onChange={(e) => {
                        updateSettings({ gamepadDeadzone: Number(e.target.value) / 100 });
                        onSyncInputSettings();
                      }}
                      className="w-full accent-[#c51d35] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="gp-sens" className="text-[#94a3b8]">
                        Stick Sensitivity
                      </label>
                      <span className="font-mono-tabular text-[#cbd5e1]">
                        {settings.gamepadSensitivity.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      id="gp-sens"
                      type="range"
                      min={50}
                      max={180}
                      step={5}
                      value={Math.round(settings.gamepadSensitivity * 100)}
                      onChange={(e) => {
                        updateSettings({ gamepadSensitivity: Number(e.target.value) / 100 });
                        onSyncInputSettings();
                      }}
                      className="w-full accent-[#c51d35] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Live Axis Readouts */}
                <div className="grid grid-cols-3 gap-3 text-[11px] bg-[#070b12] border border-[#192334] rounded p-3">
                  <div>
                    <div className="flex justify-between text-[#7c8ea6]">
                      <span>Steer</span>
                      <span className="font-mono-tabular text-[#cbd5e1]">
                        {calibration.filteredSteer.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 bg-[#151e2e] rounded overflow-hidden">
                      <div
                        className="h-full bg-[#3b82f6]"
                        style={{
                          width: `${Math.min(100, Math.abs(calibration.filteredSteer) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[#7c8ea6]">
                      <span>R2 Gas</span>
                      <span className="font-mono-tabular text-[#cbd5e1]">
                        {Math.round(calibration.rawAccelerate * 100)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 bg-[#151e2e] rounded overflow-hidden">
                      <div
                        className="h-full bg-[#22c55e]"
                        style={{ width: `${Math.round(calibration.rawAccelerate * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[#7c8ea6]">
                      <span>L2 Brake</span>
                      <span className="font-mono-tabular text-[#cbd5e1]">
                        {Math.round(calibration.rawBrake * 100)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 bg-[#151e2e] rounded overflow-hidden">
                      <div
                        className="h-full bg-[#e11d48]"
                        style={{ width: `${Math.round(calibration.rawBrake * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Customizable Key & Gamepad Bindings */}
              <div className="space-y-3 pt-3 border-t border-[#192334]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-[#94a3b8]">
                    Custom Bindings
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      updateSettings({
                        keyboardBindings: DEFAULT_KEYBOARD_BINDINGS,
                        gamepadBindings: DEFAULT_GAMEPAD_BINDINGS,
                      });
                      onSyncInputSettings();
                    }}
                    className="text-xs text-[#94a3b8] hover:text-white underline cursor-pointer"
                  >
                    Reset Defaults
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KEYBOARD_ACTION_LABELS.map(({ key, label }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between px-3 py-1.5 bg-[#070b12] border border-[#192334] rounded text-xs"
                    >
                      <span className="text-[#94a3b8]">{label}</span>
                      <button
                        type="button"
                        onClick={() => setListeningKey(key)}
                        className={`px-2 py-1 rounded font-mono-tabular cursor-pointer ${
                          listeningKey === key
                            ? 'bg-[#c51d35] text-white'
                            : 'bg-[#121a28] text-[#e2e8f0] hover:bg-[#1a2538]'
                        }`}
                      >
                        {listeningKey === key
                          ? 'Press Key...'
                          : formatKeyCodeLabel(settings.keyboardBindings[key])}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {GAMEPAD_ACTION_LABELS.map(({ key, label }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between px-3 py-1.5 bg-[#070b12] border border-[#192334] rounded text-xs"
                    >
                      <span className="text-[#94a3b8]">{label} (Pad)</span>
                      <button
                        type="button"
                        onClick={() => setListeningGp(key)}
                        className={`px-2 py-1 rounded cursor-pointer ${
                          listeningGp === key
                            ? 'bg-[#c51d35] text-white'
                            : 'bg-[#121a28] text-[#e2e8f0] hover:bg-[#1a2538]'
                        }`}
                      >
                        {listeningGp === key
                          ? 'Press Pad...'
                          : formatPlayStationButtonLabel(settings.gamepadBindings[key])}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {settingsTab === 'compatibility' && (
            <div className="space-y-4" data-testid="compatibility-diagnostics">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">Browser Environment</p>
                  <p className="mt-1 font-medium text-[#f1f5f9]">
                    {caps?.browserLabel ?? 'Detecting...'}
                  </p>
                </div>

                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">WebGL 2 Support</p>
                  <p className="mt-1 font-medium text-[#f1f5f9]">
                    {caps?.webgl2Supported
                      ? `Supported (Max ${caps.maxTextureSize}px, ${caps.maxAnisotropy}x Aniso)`
                      : 'Unavailable'}
                  </p>
                </div>

                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">WebGPU Support</p>
                  <p className="mt-1 font-medium text-[#f1f5f9]">
                    {caps?.webgpuAdapterAvailable === true
                      ? 'WebGPU Adapter Ready (Active: WebGL 2)'
                      : caps?.webgpuSupported
                        ? 'API Present, No Active Adapter (Using WebGL 2)'
                        : 'Unavailable (Using WebGL 2 Fallback)'}
                  </p>
                </div>

                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">Graphics Adapter</p>
                  <p className="mt-1 font-medium text-[#f1f5f9] truncate" title={caps?.gpuRenderer}>
                    {caps?.gpuRenderer ?? '—'}
                  </p>
                </div>

                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">Connected Controller</p>
                  <p className="mt-1 font-medium text-[#f1f5f9] truncate">
                    {connectedGamepad
                      ? `${connectedGamepad.id} (${connectedGamepad.mapping})`
                      : 'No Gamepad Connected'}
                  </p>
                </div>

                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">Graphics Profile</p>
                  <p className="mt-1 font-medium text-[#f1f5f9]">
                    Active: {QUALITY_PROFILES[settings.quality].label} · Recommended:{' '}
                    {caps ? QUALITY_PROFILES[caps.recommendedQuality].label : '—'}
                  </p>
                </div>

                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">Rendering Resolution</p>
                  <p className="mt-1 font-mono-tabular font-medium text-[#f1f5f9]">
                    {frameStats.renderResolution} (DPR{' '}
                    {caps ? caps.devicePixelRatio.toFixed(2) : '1.00'})
                  </p>
                </div>

                <div className="p-3 bg-[#070b12] border border-[#192334] rounded">
                  <p className="text-[#7c8ea6]">Frame Timing</p>
                  <p className="mt-1 font-mono-tabular font-medium text-[#f1f5f9]">
                    {frameStats.frameTimeMs > 0
                      ? `${frameStats.frameTimeMs} ms (${frameStats.fps} FPS)`
                      : 'Measuring...'}
                  </p>
                </div>
              </div>

              {caps && (
                <p className="text-xs text-[#7c8ea6] leading-relaxed">
                  {caps.consoleSupportNote}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
