import { useState } from 'react';
import { X } from 'lucide-react';
import {
  BLACK_PANTHER_PRESETS,
  PatchPresetId,
  TeamUpMode,
} from '../../config/heroStats';
import {
  computeCmPer360,
  ow2ToMarvelRivals,
  sensFromCmPer360,
  valorantToMarvelRivals,
} from '../../config/sensitivity';
import { Keybinds, useTrainerStore } from '../../store/useTrainerStore';

const KEYBIND_LABELS: Array<{ key: keyof Keybinds; label: string }> = [
  { key: 'forward', label: 'Move Forward' },
  { key: 'backward', label: 'Move Backward' },
  { key: 'left', label: 'Strafe Left' },
  { key: 'right', label: 'Strafe Right' },
  { key: 'jump', label: 'Jump / Subtle Step (Wall-Crawl)' },
  { key: 'spiritRend', label: 'Spirit Rend (50 m/s Dash)' },
  { key: 'spinningKick', label: 'Spinning Kick (Mark Dash)' },
  { key: 'ultimate', label: "Bast's Descent (Ultimate)" },
  { key: 'teamUp', label: 'Team-Up Ability' },
  { key: 'resetDrill', label: 'Reset Drill' },
];

export function SettingsModal() {
  const activeModal = useTrainerStore((s) => s.activeModal);
  const settings = useTrainerStore((s) => s.settings);
  const setActiveModal = useTrainerStore((s) => s.setActiveModal);
  const updateSettings = useTrainerStore((s) => s.updateSettings);
  const updateKeybind = useTrainerStore((s) => s.updateKeybind);

  const [tab, setTab] = useState<'sens' | 'gameplay' | 'keys'>('sens');
  const [ow2Input, setOw2Input] = useState('4.0');
  const [valInput, setValInput] = useState('0.38');
  const [listeningKey, setListeningKey] = useState<keyof Keybinds | null>(null);

  if (activeModal !== 'settings') return null;

  const cm360 = computeCmPer360(settings.dpi, settings.sensX);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#0e0b18] border border-purple-500/40 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-purple-500/20">
          <div>
            <h2 className="text-base font-black text-white tracking-wide">
              TRAINER SETTINGS & MARVEL RIVALS CALIBRATION
            </h2>
            <p className="text-xs text-slate-400">
              Yaw constant: 0.0175°/count • 16:9 hFOV baseline: 90°
            </p>
          </div>
          <button
            onClick={() => setActiveModal('none')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-5 pt-3 border-b border-white/10">
          {[
            { id: 'sens' as const, label: 'Sensitivity & Camera' },
            { id: 'gameplay' as const, label: 'Hero Stats & Drills' },
            { id: 'keys' as const, label: 'Keybinds' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-xs font-bold rounded-t-lg transition cursor-pointer ${
                tab === t.id
                  ? 'bg-purple-600/30 text-purple-200 border-b-2 border-purple-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {tab === 'sens' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-slate-300 font-semibold">Mouse DPI</span>
                  <input
                    type="number"
                    min={100}
                    max={16000}
                    step={50}
                    value={settings.dpi}
                    onChange={(e) =>
                      updateSettings({ dpi: Math.max(100, Number(e.target.value) || 800) })
                    }
                    className="rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-white"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-slate-300 font-semibold">
                    Target cm / 360° (Physical Swipe)
                  </span>
                  <input
                    type="number"
                    min={3}
                    max={100}
                    step={0.5}
                    value={Number(cm360.toFixed(2))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val > 2) {
                        const nextSens = sensFromCmPer360(settings.dpi, val);
                        updateSettings({
                          sensX: Number(nextSens.toFixed(3)),
                          ...(settings.syncSensXY
                            ? { sensY: Number(nextSens.toFixed(3)) }
                            : {}),
                        });
                      }
                    }}
                    className="rounded-lg bg-slate-900 border border-purple-500/40 px-3 py-2 text-purple-200 font-bold"
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-xl bg-slate-900/70 p-4 border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">
                    Marvel Rivals In-Game Sensitivity (X: {settings.sensX.toFixed(2)} / Y:{' '}
                    {settings.sensY.toFixed(2)})
                  </span>
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.syncSensXY}
                      onChange={(e) =>
                        updateSettings({
                          syncSensXY: e.target.checked,
                          ...(e.target.checked ? { sensY: settings.sensX } : {}),
                        })
                      }
                    />
                    Lock X = Y
                  </label>
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Horizontal Sensitivity</span>
                    <span>{settings.sensX.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={6.0}
                    step={0.01}
                    value={settings.sensX}
                    onChange={(e) => updateSettings({ sensX: Number(e.target.value) })}
                    className="w-full accent-purple-500"
                  />
                </div>

                {!settings.syncSensXY && (
                  <div>
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>Vertical Sensitivity</span>
                      <span>{settings.sensY.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={6.0}
                      step={0.01}
                      value={settings.sensY}
                      onChange={(e) => updateSettings({ sensY: Number(e.target.value) })}
                      className="w-full accent-purple-500"
                    />
                  </div>
                )}
              </div>

              {/* Quick Game Sensitivity Converters */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900/70 p-3 border border-white/10 space-y-2">
                  <div className="font-bold text-amber-300">Convert from Overwatch 2</div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step={0.1}
                      value={ow2Input}
                      onChange={(e) => setOw2Input(e.target.value)}
                      className="w-full rounded bg-slate-950 border border-white/15 px-2.5 py-1.5 text-white"
                    />
                    <button
                      onClick={() => {
                        const mr = ow2ToMarvelRivals(Number(ow2Input) || 4);
                        updateSettings({
                          sensX: Number(mr.toFixed(3)),
                          ...(settings.syncSensXY ? { sensY: Number(mr.toFixed(3)) } : {}),
                        });
                      }}
                      className="px-3 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/70 p-3 border border-white/10 space-y-2">
                  <div className="font-bold text-rose-300">Convert from Valorant</div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step={0.01}
                      value={valInput}
                      onChange={(e) => setValInput(e.target.value)}
                      className="w-full rounded bg-slate-950 border border-white/15 px-2.5 py-1.5 text-white"
                    />
                    <button
                      onClick={() => {
                        const mr = valorantToMarvelRivals(Number(valInput) || 0.35);
                        updateSettings({
                          sensX: Number(mr.toFixed(3)),
                          ...(settings.syncSensXY ? { sensY: Number(mr.toFixed(3)) } : {}),
                        });
                      }}
                      className="px-3 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>

              {/* FOV & Raw Input */}
              <div className="rounded-xl bg-slate-900/70 p-4 border border-white/10 space-y-3">
                <div className="flex justify-between">
                  <span className="font-bold text-white">
                    Horizontal FOV (Marvel Rivals Default: 90°)
                  </span>
                  <span className="text-purple-300 font-bold">{settings.hFovDeg}°</span>
                </div>
                <input
                  type="range"
                  min={75}
                  max={110}
                  step={1}
                  value={settings.hFovDeg}
                  onChange={(e) => updateSettings({ hFovDeg: Number(e.target.value) })}
                  className="w-full accent-purple-500"
                />
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={settings.rawMouseInput}
                    onChange={(e) =>
                      updateSettings({ rawMouseInput: e.target.checked })
                    }
                  />
                  Request Raw Unadjusted Mouse Input (bypasses OS pointer acceleration on Chromium)
                </label>
              </div>
            </>
          )}

          {tab === 'gameplay' && (
            <>
              <div className="space-y-2">
                <label className="font-bold text-white block">
                  Marvel Rivals Balance Preset
                </label>
                <select
                  value={settings.patchPreset}
                  onChange={(e) =>
                    updateSettings({ patchPreset: e.target.value as PatchPresetId })
                  }
                  className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-white"
                >
                  {(Object.keys(BLACK_PANTHER_PRESETS) as PatchPresetId[]).map((id) => (
                    <option key={id} value={id}>
                      {BLACK_PANTHER_PRESETS[id].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="font-bold text-white block">Team-Up Ability Mode</label>
                <select
                  value={settings.teamUpOverride}
                  onChange={(e) =>
                    updateSettings({
                      teamUpOverride: e.target.value as TeamUpMode | 'preset',
                    })
                  }
                  className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-white"
                >
                  <option value="preset">Use Patch Preset Default</option>
                  <option value="gamma_armor">
                    Gamma Vibranium Armor (Hulk — +100 Shield)
                  </option>
                  <option value="dimensional_shortcut">
                    Dimensional Shortcut (Legacy Magik — 3s Rewind + Mark)
                  </option>
                  <option value="none">Disabled</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-bold text-white">Luna Snow Bot HP</span>
                  <select
                    value={settings.botHpOverride}
                    onChange={(e) =>
                      updateSettings({ botHpOverride: Number(e.target.value) })
                    }
                    className="rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-white"
                  >
                    <option value={250}>250 HP (Squishy Breakpoint)</option>
                    <option value={275}>275 HP (Current Luna Snow)</option>
                    <option value={300}>300 HP (Tanky Support)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-bold text-white">
                    Bot Speed Multiplier ({settings.botSpeedMultiplier.toFixed(2)}x)
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.05}
                    value={settings.botSpeedMultiplier}
                    onChange={(e) =>
                      updateSettings({ botSpeedMultiplier: Number(e.target.value) })
                    }
                    className="w-full accent-purple-500 mt-2"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.instantCooldowns}
                    onChange={(e) =>
                      updateSettings({ instantCooldowns: e.target.checked })
                    }
                  />
                  Instant Cooldowns (Freeplay)
                </label>
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.infiniteUltimate}
                    onChange={(e) =>
                      updateSettings({ infiniteUltimate: e.target.checked })
                    }
                  />
                  Always Full Ultimate (Bast's Descent)
                </label>
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.showHitboxes}
                    onChange={(e) =>
                      updateSettings({ showHitboxes: e.target.checked })
                    }
                  />
                  Show Hitbox Wireframes
                </label>
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.audioEnabled}
                    onChange={(e) =>
                      updateSettings({ audioEnabled: e.target.checked })
                    }
                  />
                  Sound Effects (Reset Chimes)
                </label>
              </div>
            </>
          )}

          {tab === 'keys' && (
            <div className="space-y-2">
              {KEYBIND_LABELS.map(({ key, label }) => {
                const isListening = listeningKey === key;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-lg bg-slate-900/70 px-3 py-2 border border-white/10"
                  >
                    <span className="text-slate-200 font-medium">{label}</span>
                    <button
                      onClick={() => {
                        setListeningKey(key);
                        const handler = (e: KeyboardEvent) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (e.code !== 'Escape') {
                            updateKeybind(key, e.code);
                          }
                          setListeningKey(null);
                          window.removeEventListener('keydown', handler, true);
                        };
                        window.addEventListener('keydown', handler, true);
                      }}
                      className={`px-3 py-1 rounded font-bold cursor-pointer ${
                        isListening
                          ? 'bg-purple-600 text-white animate-pulse'
                          : 'bg-slate-800 text-purple-200 hover:bg-slate-700'
                      }`}
                    >
                      {isListening ? 'Press a key...' : settings.keybinds[key]}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
