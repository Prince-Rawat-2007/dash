import { useEffect, useState } from 'react';
import {
  Box,
  Crosshair,
  Flame,
  Gauge,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { DRILLS, DRILL_LIST } from '../../engine/drills';
import {
  getCmPer360,
  getEffectiveStats,
  useTrainerStore,
} from '../../store/useTrainerStore';

function formatKeyLabel(code: string): string {
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'Space') return 'SPACE';
  if (code.startsWith('Key')) return code.slice(3);
  return code.toUpperCase();
}

export function HUD() {
  const activeDrill = useTrainerStore((s) => s.activeDrill);
  const isPointerLocked = useTrainerStore((s) => s.isPointerLocked);
  const activeModal = useTrainerStore((s) => s.activeModal);
  const settings = useTrainerStore((s) => s.settings);
  const hud = useTrainerStore((s) => s.hud);
  const telemetry = useTrainerStore((s) => s.telemetry);

  const setActiveDrill = useTrainerStore((s) => s.setActiveDrill);
  const triggerDrillReset = useTrainerStore((s) => s.triggerDrillReset);
  const setActiveModal = useTrainerStore((s) => s.setActiveModal);
  const updateSettings = useTrainerStore((s) => s.updateSettings);
  const resetTelemetry = useTrainerStore((s) => s.resetTelemetry);

  const [hitFlashActive, setHitFlashActive] = useState(false);

  useEffect(() => {
    if (hud.lastHitMarkerAt === 0) return;
    setHitFlashActive(true);
    const id = window.setTimeout(() => setHitFlashActive(false), 260);
    return () => window.clearTimeout(id);
  }, [hud.lastHitMarkerAt]);

  const drill = DRILLS[activeDrill];
  const stats = getEffectiveStats(settings);
  const cm360 = getCmPer360(settings);
  const resetRatePct =
    telemetry.dashesUsed > 0
      ? Math.round((telemetry.dashesReset / telemetry.dashesUsed) * 100)
      : 100;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top Bar: Drill Switcher + Quick Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-950/80 p-1.5 backdrop-blur-md border border-purple-500/30">
            <div className="px-2.5 py-1 text-xs font-black tracking-wider text-purple-300 uppercase flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Wakanda Dash Lab
            </div>
            <div className="h-4 w-px bg-purple-500/30" />
            {DRILL_LIST.map((d) => {
              const active = d.id === activeDrill;
              return (
                <button
                  key={d.id}
                  onClick={() => setActiveDrill(d.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-purple-600 text-white shadow-[0_0_12px_rgba(157,78,221,0.6)]'
                      : 'text-slate-300 hover:bg-purple-900/40 hover:text-white'
                  }`}
                >
                  {d.name}
                </button>
              );
            })}
          </div>

          {/* Drill Hint Banner */}
          <div className="flex items-center gap-3 rounded-lg bg-slate-950/70 px-3 py-1.5 backdrop-blur-sm border border-white/10 text-xs max-w-2xl">
            <span className="font-bold text-purple-300">{drill.subtitle}:</span>
            <span className="text-slate-300">{drill.goalHint}</span>
          </div>
        </div>

        {/* Top Right: Quick Modifiers & Telemetry */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-950/80 p-1.5 backdrop-blur-md border border-purple-500/30">
            <button
              onClick={() =>
                updateSettings({ instantCooldowns: !settings.instantCooldowns })
              }
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                settings.instantCooldowns
                  ? 'bg-emerald-600/80 text-white'
                  : 'bg-slate-800/80 text-slate-300 hover:text-white'
              }`}
              title="Toggle Instant Cooldowns (Freeplay)"
            >
              Freeplay CD: {settings.instantCooldowns ? 'ON' : 'OFF'}
            </button>

            <button
              onClick={() =>
                updateSettings({
                  timeScale:
                    settings.timeScale === 1.0
                      ? 0.75
                      : settings.timeScale === 0.75
                        ? 0.5
                        : 1.0,
                })
              }
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800/80 text-slate-200 hover:bg-slate-700 cursor-pointer"
              title="Cycle Game Speed for 180° Muscle Memory"
            >
              Speed: {settings.timeScale}x
            </button>

            <button
              onClick={() => updateSettings({ showHitboxes: !settings.showHitboxes })}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                settings.showHitboxes
                  ? 'bg-sky-600/80 text-white'
                  : 'bg-slate-800/80 text-slate-300 hover:text-white'
              }`}
            >
              Hitboxes
            </button>

            <button
              onClick={() => triggerDrillReset()}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800/80 text-slate-200 hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
              title="Reset Drill (R)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>

            <button
              onClick={() => setActiveModal('models')}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800/80 text-slate-200 hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Models
            </button>

            <button
              onClick={() => setActiveModal('settings')}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-700/80 text-white hover:bg-purple-600 flex items-center gap-1 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Sens & Setup (Tab)
            </button>
          </div>

          {/* Live Telemetry Card */}
          <div className="pointer-events-auto rounded-xl bg-slate-950/75 px-3.5 py-2.5 backdrop-blur-md border border-purple-500/25 text-xs w-64 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-purple-300">
              <span className="flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5" /> Dash Telemetry
              </span>
              <button
                onClick={resetTelemetry}
                className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div className="text-slate-400">Reset Streak</div>
              <div className="text-right font-bold text-purple-200">
                {telemetry.resetStreak}{' '}
                <span className="text-slate-500 font-normal">
                  (Best {telemetry.bestStreak})
                </span>
              </div>

              <div className="text-slate-400">Reset Accuracy</div>
              <div className="text-right font-bold text-emerald-300">
                {resetRatePct}%{' '}
                <span className="text-slate-500 font-normal">
                  ({telemetry.dashesReset}/{telemetry.dashesUsed})
                </span>
              </div>

              <div className="text-slate-400">180° Flick Time</div>
              <div className="text-right font-bold text-amber-300">
                {telemetry.last180TimeMs !== null ? `${telemetry.last180TimeMs}ms` : '—'}
                {telemetry.avg180TimeMs !== null && (
                  <span className="text-slate-500 font-normal">
                    {' '}
                    (avg {Math.round(telemetry.avg180TimeMs)})
                  </span>
                )}
              </div>

              <div className="text-slate-400">180° Angle Err</div>
              <div className="text-right font-bold text-sky-300">
                {telemetry.last180ErrorDeg !== null
                  ? `${telemetry.last180ErrorDeg > 0 ? '+' : ''}${telemetry.last180ErrorDeg}°`
                  : '—'}
              </div>

              <div className="text-slate-400">275 HP TTK</div>
              <div className="text-right font-bold text-rose-300">
                {telemetry.lastTtkMs !== null ? `${telemetry.lastTtkMs}ms` : '—'}
                {telemetry.bestTtkMs !== null && (
                  <span className="text-slate-500 font-normal">
                    {' '}
                    (best {telemetry.bestTtkMs})
                  </span>
                )}
              </div>

              <div className="text-slate-400">Sens / cm360</div>
              <div className="text-right font-semibold text-slate-200">
                {settings.sensX.toFixed(2)} ({cm360.toFixed(1)}cm)
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Center Crosshair + Hitmarker + Click-to-Lock Prompt */}
      <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
        {/* Crosshair */}
        <div className="relative flex items-center justify-center">
          <div
            className={`w-1.5 h-1.5 rounded-full transition-colors ${
              hud.activeMarksCount > 0
                ? 'bg-purple-300 shadow-[0_0_8px_#c77dff]'
                : 'bg-white/90 shadow-[0_0_4px_#000]'
            }`}
          />
          <div className="absolute w-5 h-5 border border-white/25 rounded-full" />

          {/* Dynamic Hitmarker */}
          {hitFlashActive && (
            <div
              className={`absolute flex flex-col items-center ${
                hud.lastHitMarkerType === 'kill'
                  ? 'text-rose-400'
                  : hud.lastHitMarkerType === 'mark_reset'
                    ? 'text-purple-300'
                    : 'text-white'
              }`}
            >
              <Crosshair className="w-7 h-7 rotate-45 opacity-90" />
              {hud.lastDashStatusText && (
                <span className="mt-7 px-2 py-0.5 rounded bg-slate-950/85 border border-purple-400/50 text-[11px] font-black tracking-wider whitespace-nowrap">
                  {hud.lastDashStatusText}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Pointer Lock Overlay when unlocked & no modal open */}
        {!isPointerLocked && activeModal === 'none' && (
          <div className="pointer-events-none mt-36 rounded-2xl bg-slate-950/85 px-6 py-4 backdrop-blur-md border border-purple-500/40 text-center shadow-2xl">
            <div className="text-sm font-bold text-white">
              Click anywhere on the arena to lock mouse & start
            </div>
            <div className="mt-1 text-xs text-slate-300">
              <span className="text-purple-300 font-semibold">LMB</span> Claws •{' '}
              <span className="text-purple-300 font-semibold">RMB</span> Spear •{' '}
              <span className="text-purple-300 font-semibold">Shift</span> Spirit Rend •{' '}
              <span className="text-purple-300 font-semibold">E</span> Kick •{' '}
              <span className="text-purple-300 font-semibold">Q</span> Ult •{' '}
              <span className="text-purple-300 font-semibold">Tab</span> Settings
            </div>
          </div>
        )}
      </div>

      {/* Bottom HUD: Left Health/Status & Right Abilities */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom Left: Black Panther Health + Shield + Bonus HP */}
        <div className="rounded-xl bg-slate-950/80 px-4 py-3 backdrop-blur-md border border-purple-500/30 w-72">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <span className="text-purple-200 tracking-wide">BLACK PANTHER</span>
            <span className="text-white text-sm">
              {Math.ceil(hud.hp + hud.shieldHp + hud.bonusHp)}
              <span className="text-slate-400 text-xs font-normal">
                {' '}
                / {hud.maxBaseHp + hud.maxShieldHp}
              </span>
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-900 rounded-full overflow-hidden flex border border-white/10">
            <div
              className="h-full bg-white transition-[width] duration-75"
              style={{
                width: `${(hud.hp / (hud.maxBaseHp + hud.maxShieldHp + stats.spiritRendMaxBonusHp)) * 100}%`,
              }}
            />
            <div
              className="h-full bg-cyan-400 transition-[width] duration-75"
              style={{
                width: `${(hud.shieldHp / (hud.maxBaseHp + hud.maxShieldHp + stats.spiritRendMaxBonusHp)) * 100}%`,
              }}
            />
            <div
              className="h-full bg-purple-400 transition-[width] duration-75"
              style={{
                width: `${(hud.bonusHp / (hud.maxBaseHp + hud.maxShieldHp + stats.spiritRendMaxBonusHp)) * 100}%`,
              }}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
              Base {hud.hp}
            </span>
            {hud.maxShieldHp > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-950/90 text-cyan-300 border border-cyan-500/30">
                Shield {hud.shieldHp}
              </span>
            )}
            {hud.bonusHp > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-purple-950/90 text-purple-300 border border-purple-500/40">
                +{hud.bonusHp} Bonus HP
              </span>
            )}
            {hud.isWallRunning && (
              <span className="px-1.5 py-0.5 rounded bg-fuchsia-900/80 text-fuchsia-200 border border-fuchsia-400/50">
                SUBTLE STEP 10m/s
              </span>
            )}
            {hud.isAirborne && hud.doubleJumpReady && !hud.isWallRunning && (
              <span className="px-1.5 py-0.5 rounded bg-violet-900/80 text-violet-200 border border-violet-400/50">
                DOUBLE JUMP READY
              </span>
            )}
            {hud.cunningActive && (
              <span className="px-1.5 py-0.5 rounded bg-amber-900/80 text-amber-200">
                CUNNING +20% DMG
              </span>
            )}
          </div>
        </div>

        {/* Bottom Right: Ability Cooldown Dock */}
        <div className="flex items-end gap-2">
          <AbilityTile
            keyLabel="LMB"
            name="Claws"
            sub="35 DMG"
            cooldown={0}
            ready={true}
            icon={<Box className="w-4 h-4" />}
          />
          <AbilityTile
            keyLabel="RMB"
            name="Spear"
            sub={`${hud.spearCharges}/${hud.spearMaxCharges} CHG`}
            cooldown={hud.spearCharges === 0 ? hud.spearCooldownRemaining : 0}
            ready={hud.spearCharges > 0}
            highlight={hud.spearCharges > 0}
            icon={<Sparkles className="w-4 h-4" />}
          />
          <AbilityTile
            keyLabel={formatKeyLabel(settings.keybinds.spiritRend)}
            name="Spirit Rend"
            sub="50m/s • 80"
            cooldown={hud.spiritRendCooldown}
            ready={hud.spiritRendCooldown <= 0}
            highlight={hud.spiritRendCooldown <= 0}
            active={hud.isDashing}
            icon={<Zap className="w-4 h-4" />}
          />
          <AbilityTile
            keyLabel={formatKeyLabel(settings.keybinds.spinningKick)}
            name="Spin Kick"
            sub={stats.spinningKickOmnidirectional ? 'OMNI • 75' : '75 DMG'}
            cooldown={hud.spinningKickCooldown}
            ready={hud.spinningKickCooldown <= 0}
            active={hud.isKicking}
            icon={<RotateCcw className="w-4 h-4" />}
          />
          <AbilityTile
            keyLabel={formatKeyLabel(settings.keybinds.ultimate)}
            name="Bast's Ult"
            sub={
              hud.ultReady
                ? 'READY • 150'
                : `${Math.floor((hud.ultCharge / stats.ultEnergyCost) * 100)}%`
            }
            cooldown={0}
            ready={hud.ultReady}
            highlight={hud.ultReady}
            icon={<Flame className="w-4 h-4" />}
          />
          {stats.defaultTeamUp !== 'none' && (
            <AbilityTile
              keyLabel={formatKeyLabel(settings.keybinds.teamUp)}
              name={
                stats.defaultTeamUp === 'gamma_armor' ? 'Gamma' : 'Shortcut'
              }
              sub={
                stats.defaultTeamUp === 'gamma_armor' ? '+100 SHLD' : '3s REWIND'
              }
              cooldown={hud.teamUpCooldown}
              ready={hud.teamUpCooldown <= 0}
              active={hud.teamUpActive}
              icon={<Shield className="w-4 h-4" />}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function AbilityTile({
  keyLabel,
  name,
  sub,
  cooldown,
  ready,
  highlight,
  active,
  icon,
}: {
  keyLabel: string;
  name: string;
  sub: string;
  cooldown: number;
  ready: boolean;
  highlight?: boolean;
  active?: boolean;
  icon: React.ReactNode;
}) {
  return (
    <div
      className={`relative flex flex-col items-center justify-between w-20 h-22 rounded-xl p-2 backdrop-blur-md border transition ${
        active
          ? 'bg-purple-600/80 border-purple-200 shadow-[0_0_20px_rgba(199,125,255,0.8)]'
          : ready && highlight
            ? 'bg-slate-900/90 border-purple-400/70 vibranium-glow'
            : ready
              ? 'bg-slate-900/85 border-white/15'
              : 'bg-slate-950/85 border-white/5 opacity-60'
      }`}
    >
      <div className="w-full flex items-center justify-between text-[10px] font-bold">
        <span className="px-1 py-0.2 rounded bg-slate-800 text-purple-200">
          {keyLabel}
        </span>
        <span className="text-purple-300">{icon}</span>
      </div>

      {cooldown > 0 ? (
        <div className="text-lg font-black text-amber-300">
          {cooldown.toFixed(1)}s
        </div>
      ) : (
        <div className="text-[11px] font-bold text-white text-center leading-tight">
          {name}
        </div>
      )}

      <div className="text-[9px] font-semibold text-slate-300 text-center">
        {sub}
      </div>
    </div>
  );
}
