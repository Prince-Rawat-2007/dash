import {
  BlackPantherStats,
  LUNA_SNOW_STATS,
} from '../config/heroStats';
import { shortestAngleDiffDeg } from '../config/sensitivity';
import { ARENA_BLOCKS, ARENA_HALF } from './arenaGeometry';
import {
  Vec3,
  bastDescentHitCheck,
  clamp,
  dist,
  normalize,
  resolveArenaCollision,
  sphereVsCapsule,
  sweptSphereVsCapsule,
} from './collision';
import { BotMovementMode, DRILLS, DrillId } from './drills';

export interface SpearProjectile {
  id: number;
  pos: Vec3;
  vel: Vec3;
  age: number;
}

export interface VisualBurst {
  id: number;
  kind: 'spear_aoe' | 'dash_reset' | 'ult_wave' | 'dimensional_boom' | 'claw_slash';
  pos: Vec3;
  yaw: number;
  pitch: number;
  radius: number;
  age: number;
  maxAge: number;
}

export interface DashTrailSegment {
  id: number;
  start: Vec3;
  end: Vec3;
  kind: 'spirit_rend' | 'spinning_kick';
  age: number;
  maxAge: number;
}

export interface BotEntity {
  id: string;
  spawnPos: Vec3;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  movement: BotMovementMode;
  strafeWidth: number;
  strafePhase: number;
  strafeDir: number;
  skateRampTimer: number;
  isSkating: boolean;
  vibraniumMarkRemaining: number; // >0 means marked
  firstHitTimeSec: number | null; // for TTK measurement
  hitFlashTimer: number;
  hitByCurrentDash: boolean;
}

export interface PositionHistorySample {
  time: number;
  pos: Vec3;
}

export interface PlayerState {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  isWallRunning: boolean;
  wallNormal: Vec3 | null;
  wallTopY: number | null;
  doubleJumpAvailable: boolean;
  doubleJumpCooldown: number;
  doubleJumpFlipTimer: number;
  wallDetachCooldown: number;

  hp: number;
  shieldHp: number;
  bonusHp: number;
  outOfCombatTimer: number;

  // Abilities
  spearCharges: number;
  spearRechargeTimer: number;

  spiritRendCooldown: number;
  spiritRendActiveTimer: number;
  spiritRendDir: Vec3;
  spiritRendHitMarkedInDash: boolean;
  spiritRendEndedResetWait: boolean;

  spinningKickCooldown: number;
  spinningKickActiveTimer: number;
  spinningKickDir: Vec3;

  clawsCooldown: number;

  ultCharge: number;
  ultStartupTimer: number;
  ultPendingOrigin: Vec3;
  ultPendingYaw: number;

  teamUpCooldown: number;
  gammaArmorActiveTimer: number;
  history: PositionHistorySample[];

  // 180 ghost dash telemetry tracking
  lastDashEndTimeSec: number | null;
  lastDashStartYaw: number | null;
  lastDashWasReset: boolean;
}

export interface SimInputState {
  moveForward: number; // -1..1
  moveRight: number; // -1..1
  jumpHeld: boolean;
  jumpPressed: boolean;
  lmbPressed: boolean; // Claws
  rmbPressed: boolean; // Spear Toss
  shiftPressed: boolean; // Spirit Rend
  kickPressed: boolean; // Spinning Kick
  ultPressed: boolean; // Bast's Descent
  teamUpPressed: boolean; // Team-Up
  aimTargetWorld: Vec3 | null;
}

export interface SimEvents {
  onSpearThrow?: () => void;
  onSpearImpact?: (markedCount: number) => void;
  onDashStart?: () => void;
  onDashEnd?: (reset: boolean) => void;
  onSpinningKick?: () => void;
  onClawSlash?: (hit: boolean) => void;
  onUltimate?: () => void;
  onTeamUp?: () => void;
  onJump?: (isDouble: boolean) => void;
  onWallLatch?: () => void;
  onBotKilled?: (ttkMs: number | null) => void;
  onMarksApplied?: (count: number) => void;
  on180Flick?: (timeMs: number, errorDeg: number) => void;
  onHitMarker?: (type: 'normal' | 'mark_reset' | 'kill', statusText?: string) => void;
}

export interface SimSettingsView {
  instantCooldowns: boolean;
  infiniteUltimate: boolean;
  botHpOverride: number;
  botSpeedMultiplier: number;
}

export interface SimulationState {
  elapsedTime: number;
  nextEntityId: number;
  player: PlayerState;
  bots: BotEntity[];
  projectiles: SpearProjectile[];
  bursts: VisualBurst[];
  trails: DashTrailSegment[];
  respawnDelay: number;
}

export function getLookDirection(yaw: number, pitch: number): Vec3 {
  const cosP = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosP,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosP,
  };
}

export function getForwardXZ(yaw: number): Vec3 {
  return { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
}

export function getRightXZ(yaw: number): Vec3 {
  return { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
}

export function createSimulation(
  drillId: DrillId,
  stats: BlackPantherStats,
  botHpOverride?: number
): SimulationState {
  const drill = DRILLS[drillId];
  const botHp = botHpOverride ?? drill.defaultBotHp;

  const bots: BotEntity[] = drill.bots.map((b, idx) => ({
    id: b.id,
    spawnPos: { ...b.position },
    pos: { ...b.position },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    hp: botHp,
    maxHp: botHp,
    alive: true,
    respawnTimer: 0,
    movement: b.movement,
    strafeWidth: b.strafeWidth ?? 6,
    strafePhase: idx * 1.35,
    strafeDir: idx % 2 === 0 ? 1 : -1,
    skateRampTimer: 0,
    isSkating: false,
    vibraniumMarkRemaining: b.startMarked ? stats.vibraniumMarkDuration : 0,
    firstHitTimeSec: null,
    hitFlashTimer: 0,
    hitByCurrentDash: false,
  }));

  return {
    elapsedTime: 0,
    nextEntityId: 1,
    respawnDelay: drill.respawnDelay,
    projectiles: [],
    bursts: [],
    trails: [],
    bots,
    player: {
      pos: { ...drill.playerSpawn },
      vel: { x: 0, y: 0, z: 0 },
      yaw: drill.playerYaw,
      pitch: -0.04,
      grounded: true,
      isWallRunning: false,
      wallNormal: null,
      wallTopY: null,
      doubleJumpAvailable: true,
      doubleJumpCooldown: 0,
      doubleJumpFlipTimer: 0,
      wallDetachCooldown: 0,

      hp: stats.baseHp,
      shieldHp: stats.shieldHp,
      bonusHp: 0,
      outOfCombatTimer: 0,

      spearCharges: stats.spearCharges,
      spearRechargeTimer: 0,

      spiritRendCooldown: 0,
      spiritRendActiveTimer: 0,
      spiritRendDir: getForwardXZ(drill.playerYaw),
      spiritRendHitMarkedInDash: false,
      spiritRendEndedResetWait: false,

      spinningKickCooldown: 0,
      spinningKickActiveTimer: 0,
      spinningKickDir: getForwardXZ(drill.playerYaw),

      clawsCooldown: 0,

      ultCharge: stats.ultEnergyCost,
      ultStartupTimer: 0,
      ultPendingOrigin: { ...drill.playerSpawn },
      ultPendingYaw: drill.playerYaw,

      teamUpCooldown: 0,
      gammaArmorActiveTimer: 0,
      history: [{ time: 0, pos: { ...drill.playerSpawn } }],

      lastDashEndTimeSec: null,
      lastDashStartYaw: null,
      lastDashWasReset: false,
    },
  };
}

function applyDamageToBot(
  sim: SimulationState,
  bot: BotEntity,
  rawDamage: number,
  stats: BlackPantherStats,
  events: SimEvents
): boolean {
  if (!bot.alive) return false;
  const effectiveHp = sim.player.hp + sim.player.shieldHp;
  const mult =
    effectiveHp < stats.cunningThresholdHp ? stats.cunningDamageMultiplier : 1.0;
  const dmg = Math.round(rawDamage * mult);

  if (bot.firstHitTimeSec === null) {
    bot.firstHitTimeSec = sim.elapsedTime;
  }
  bot.hp = Math.max(0, bot.hp - dmg);
  bot.hitFlashTimer = 0.16;

  if (bot.hp <= 0) {
    bot.alive = false;
    bot.vibraniumMarkRemaining = 0;
    bot.respawnTimer = sim.respawnDelay;
    const ttkMs =
      bot.firstHitTimeSec !== null
        ? Math.round((sim.elapsedTime - bot.firstHitTimeSec) * 1000)
        : null;
    events.onBotKilled?.(ttkMs);
    events.onHitMarker?.('kill', ttkMs !== null ? `ELIM ${ttkMs}ms` : 'ELIMINATED');
    return true;
  }
  return false;
}

function detonateSpear(
  sim: SimulationState,
  impactPos: Vec3,
  stats: BlackPantherStats,
  events: SimEvents
) {
  sim.bursts.push({
    id: sim.nextEntityId++,
    kind: 'spear_aoe',
    pos: { ...impactPos },
    yaw: 0,
    pitch: 0,
    radius: stats.spearAoeRadius,
    age: 0,
    maxAge: 0.38,
  });

  let markedCount = 0;
  let killedAny = false;
  for (const bot of sim.bots) {
    if (!bot.alive) continue;
    const hit = sphereVsCapsule(
      impactPos,
      stats.spearAoeRadius,
      bot.pos,
      LUNA_SNOW_STATS.capsuleRadius,
      LUNA_SNOW_STATS.capsuleHeight
    );
    if (hit) {
      bot.vibraniumMarkRemaining = stats.vibraniumMarkDuration;
      markedCount++;
      const killed = applyDamageToBot(sim, bot, stats.spearDamage, stats, events);
      if (killed) killedAny = true;
    }
  }

  if (markedCount > 0) {
    events.onMarksApplied?.(markedCount);
    if (!killedAny) {
      events.onHitMarker?.('normal', `MARKED ×${markedCount}`);
    }
  }
  events.onSpearImpact?.(markedCount);
}

function stepBots(
  sim: SimulationState,
  dt: number,
  settings: SimSettingsView
) {
  const speedScale = settings.botSpeedMultiplier;

  for (const bot of sim.bots) {
    if (!bot.alive) {
      bot.respawnTimer -= dt;
      if (bot.respawnTimer <= 0) {
        bot.alive = true;
        bot.maxHp = settings.botHpOverride;
        bot.hp = settings.botHpOverride;
        bot.pos = { ...bot.spawnPos };
        bot.vel = { x: 0, y: 0, z: 0 };
        bot.vibraniumMarkRemaining = 0;
        bot.firstHitTimeSec = null;
        bot.skateRampTimer = 0;
        bot.isSkating = false;
        bot.hitFlashTimer = 0;
      }
      continue;
    }

    if (bot.hitFlashTimer > 0) {
      bot.hitFlashTimer = Math.max(0, bot.hitFlashTimer - dt);
    }

    if (bot.vibraniumMarkRemaining > 0) {
      bot.vibraniumMarkRemaining = Math.max(0, bot.vibraniumMarkRemaining - dt);
    }

    if (bot.movement === 'static') {
      bot.vel.x = 0;
      bot.vel.z = 0;
      continue;
    }

    if (bot.movement === 'strafe_walk') {
      const speed = LUNA_SNOW_STATS.walkSpeed * speedScale;
      const offsetX = bot.pos.x - bot.spawnPos.x;
      if (offsetX > bot.strafeWidth * 0.5) bot.strafeDir = -1;
      if (offsetX < -bot.strafeWidth * 0.5) bot.strafeDir = 1;
      bot.vel.x = bot.strafeDir * speed;
      bot.vel.z = 0;
      bot.isSkating = false;
      bot.yaw = bot.strafeDir > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else if (bot.movement === 'smooth_skate') {
      bot.skateRampTimer += dt;
      const ramp = clamp(
        bot.skateRampTimer / LUNA_SNOW_STATS.skateRampSeconds,
        0,
        1
      );
      const baseSpd = LUNA_SNOW_STATS.walkSpeed;
      const skateSpd = LUNA_SNOW_STATS.skateSpeed;
      const speed = (baseSpd + (skateSpd - baseSpd) * ramp) * speedScale;
      bot.isSkating = ramp > 0.75;

      const offsetX = bot.pos.x - bot.spawnPos.x;
      if (offsetX > bot.strafeWidth * 0.5) bot.strafeDir = -1;
      if (offsetX < -bot.strafeWidth * 0.5) bot.strafeDir = 1;
      bot.vel.x = bot.strafeDir * speed;
      bot.vel.z = Math.sin(sim.elapsedTime * 2.1 + bot.strafePhase) * 2.2 * speedScale;
      bot.yaw = Math.atan2(-bot.vel.x, -bot.vel.z);
    } else if (bot.movement === 'random_kite') {
      bot.skateRampTimer += dt;
      const t = sim.elapsedTime + bot.strafePhase;
      const speed = LUNA_SNOW_STATS.walkSpeed * 1.15 * speedScale;
      const targetX = bot.spawnPos.x + Math.sin(t * 1.3) * 4.5;
      const targetZ = bot.spawnPos.z + Math.cos(t * 0.9) * 3.5;
      const dx = targetX - bot.pos.x;
      const dz = targetZ - bot.pos.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > 0.1) {
        bot.vel.x = (dx / d) * speed;
        bot.vel.z = (dz / d) * speed;
        bot.yaw = Math.atan2(-bot.vel.x, -bot.vel.z);
      }
      bot.isSkating = true;
    }

    bot.pos.x += bot.vel.x * dt;
    bot.pos.z += bot.vel.z * dt;

    const resolved = resolveArenaCollision(
      bot.pos,
      bot.vel,
      LUNA_SNOW_STATS.capsuleRadius,
      LUNA_SNOW_STATS.capsuleHeight,
      ARENA_BLOCKS,
      ARENA_HALF - 0.8
    );
    bot.pos = resolved.pos;
    bot.vel = resolved.vel;
  }
}

export function stepSimulation(
  sim: SimulationState,
  input: SimInputState,
  stats: BlackPantherStats,
  settings: SimSettingsView,
  events: SimEvents,
  dt: number
) {
  sim.elapsedTime += dt;
  const p = sim.player;

  // 1. Update visual bursts & trails
  for (let i = sim.bursts.length - 1; i >= 0; i--) {
    sim.bursts[i].age += dt;
    if (sim.bursts[i].age >= sim.bursts[i].maxAge) {
      sim.bursts.splice(i, 1);
    }
  }
  for (let i = sim.trails.length - 1; i >= 0; i--) {
    sim.trails[i].age += dt;
    if (sim.trails[i].age >= sim.trails[i].maxAge) {
      sim.trails.splice(i, 1);
    }
  }

  // 2. Cooldowns & regeneration
  if (settings.instantCooldowns) {
    p.spearCharges = stats.spearCharges;
    p.spearRechargeTimer = 0;
    p.spiritRendCooldown = 0;
    p.spinningKickCooldown = 0;
    p.teamUpCooldown = 0;
  } else {
    if (p.spearCharges < stats.spearCharges) {
      p.spearRechargeTimer += dt;
      if (p.spearRechargeTimer >= stats.spearCooldown) {
        p.spearCharges++;
        p.spearRechargeTimer =
          p.spearCharges < stats.spearCharges
            ? p.spearRechargeTimer - stats.spearCooldown
            : 0;
      }
    } else {
      p.spearRechargeTimer = 0;
    }
    if (p.spiritRendCooldown > 0) {
      p.spiritRendCooldown = Math.max(0, p.spiritRendCooldown - dt);
    }
    if (p.spinningKickCooldown > 0) {
      p.spinningKickCooldown = Math.max(0, p.spinningKickCooldown - dt);
    }
    if (p.teamUpCooldown > 0) {
      p.teamUpCooldown = Math.max(0, p.teamUpCooldown - dt);
    }
  }

  if (settings.infiniteUltimate) {
    p.ultCharge = stats.ultEnergyCost;
  } else if (p.ultCharge < stats.ultEnergyCost) {
    p.ultCharge = Math.min(stats.ultEnergyCost, p.ultCharge + 60 * dt);
  }

  if (p.clawsCooldown > 0) p.clawsCooldown = Math.max(0, p.clawsCooldown - dt);
  if (p.doubleJumpCooldown > 0) {
    p.doubleJumpCooldown = Math.max(0, p.doubleJumpCooldown - dt);
  }
  if (p.doubleJumpFlipTimer > 0) {
    p.doubleJumpFlipTimer = Math.max(0, p.doubleJumpFlipTimer - dt);
  }
  if (p.wallDetachCooldown > 0) {
    p.wallDetachCooldown = Math.max(0, p.wallDetachCooldown - dt);
  }
  if (p.gammaArmorActiveTimer > 0) {
    p.gammaArmorActiveTimer = Math.max(0, p.gammaArmorActiveTimer - dt);
  }

  // Record position history every ~50ms for Dimensional Shortcut (3s window)
  const lastHist = p.history[p.history.length - 1];
  if (!lastHist || sim.elapsedTime - lastHist.time >= 0.05) {
    p.history.push({ time: sim.elapsedTime, pos: { ...p.pos } });
    while (p.history.length > 0 && sim.elapsedTime - p.history[0].time > 3.5) {
      p.history.shift();
    }
  }

  // Bonus HP gentle decay after 4s
  if (p.bonusHp > 0) {
    p.outOfCombatTimer += dt;
    if (p.outOfCombatTimer > 4.0) {
      p.bonusHp = Math.max(0, p.bonusHp - 15 * dt);
    }
  }

  // 3. Ability Triggers (only when not locked in another dash or ult startup)
  const busyInMovementAbility =
    p.spiritRendActiveTimer > 0 || p.spinningKickActiveTimer > 0 || p.ultStartupTimer > 0;

  // Spear Toss (RMB) — can be cast smoothly between dashes!
  if (
    input.rmbPressed &&
    p.spearCharges > 0 &&
    p.spiritRendActiveTimer <= 0 &&
    p.ultStartupTimer <= 0
  ) {
    p.spearCharges--;
    const spawnPos: Vec3 = {
      x: p.pos.x + getRightXZ(p.yaw).x * 0.35,
      y: p.pos.y + 1.45,
      z: p.pos.z + getRightXZ(p.yaw).z * 0.35,
    };

    let dir = getLookDirection(p.yaw, p.pitch);
    if (input.aimTargetWorld) {
      const toTarget = {
        x: input.aimTargetWorld.x - spawnPos.x,
        y: input.aimTargetWorld.y - spawnPos.y,
        z: input.aimTargetWorld.z - spawnPos.z,
      };
      if (dist(spawnPos, input.aimTargetWorld) > 1.2) {
        dir = normalize(toTarget);
      }
    }

    sim.projectiles.push({
      id: sim.nextEntityId++,
      pos: spawnPos,
      vel: {
        x: dir.x * stats.spearSpeed,
        y: dir.y * stats.spearSpeed + 1.1, // slight ballistic arc compensation
        z: dir.z * stats.spearSpeed,
      },
      age: 0,
    });
    events.onSpearThrow?.();
  }

  // Vibranium Claws (LMB)
  if (
    input.lmbPressed &&
    p.clawsCooldown <= 0 &&
    p.spiritRendActiveTimer <= 0 &&
    p.ultStartupTimer <= 0
  ) {
    p.clawsCooldown = stats.clawsInterval;
    const fwd = getLookDirection(p.yaw, p.pitch);
    const meleeCenter: Vec3 = {
      x: p.pos.x + fwd.x * (stats.clawsRange * 0.58),
      y: p.pos.y + 1.1 + fwd.y * (stats.clawsRange * 0.58),
      z: p.pos.z + fwd.z * (stats.clawsRange * 0.58),
    };

    sim.bursts.push({
      id: sim.nextEntityId++,
      kind: 'claw_slash',
      pos: { x: p.pos.x, y: p.pos.y + 1.15, z: p.pos.z },
      yaw: p.yaw,
      pitch: p.pitch,
      radius: stats.clawsRange,
      age: 0,
      maxAge: 0.16,
    });

    let hitAny = false;
    let killedAny = false;
    for (const bot of sim.bots) {
      if (!bot.alive) continue;
      if (
        sphereVsCapsule(
          meleeCenter,
          stats.clawsRadius,
          bot.pos,
          LUNA_SNOW_STATS.capsuleRadius,
          LUNA_SNOW_STATS.capsuleHeight
        )
      ) {
        hitAny = true;
        const killed = applyDamageToBot(sim, bot, stats.clawsDamage, stats, events);
        if (killed) killedAny = true;
      }
    }
    if (hitAny && !killedAny) {
      events.onHitMarker?.('normal');
    }
    events.onClawSlash?.(hitAny);
  }

  // Spirit Rend (Shift)
  if (input.shiftPressed && p.spiritRendCooldown <= 0 && !busyInMovementAbility) {
    // Check 180-degree Ghost Dash telemetry if chaining immediately after a reset dash
    if (
      p.lastDashEndTimeSec !== null &&
      p.lastDashStartYaw !== null &&
      p.lastDashWasReset
    ) {
      const elapsedMs = (sim.elapsedTime - p.lastDashEndTimeSec) * 1000;
      if (elapsedMs <= 2000) {
        const yawDiffDeg = Math.abs(shortestAngleDiffDeg(p.lastDashStartYaw, p.yaw));
        // Only count as a 180 flick attempt if the player turned >= 90 deg
        if (yawDiffDeg >= 90) {
          const signedError = yawDiffDeg - 180;
          events.on180Flick?.(Math.round(elapsedMs), Math.round(signedError * 10) / 10);
        }
      }
    }

    p.spiritRendActiveTimer = stats.spiritRendDuration;
    p.spiritRendCooldown = settings.instantCooldowns ? 0 : stats.spiritRendCooldown;
    p.spiritRendDir = getLookDirection(p.yaw, p.pitch);
    p.spiritRendHitMarkedInDash = false;
    p.lastDashStartYaw = p.yaw;
    p.isWallRunning = false;

    for (const bot of sim.bots) {
      bot.hitByCurrentDash = false;
    }
    events.onDashStart?.();
  }

  // Spinning Kick (E)
  if (input.kickPressed && p.spinningKickCooldown <= 0 && !busyInMovementAbility) {
    p.spinningKickActiveTimer = stats.spinningKickDuration;
    p.spinningKickCooldown = settings.instantCooldowns ? 0 : stats.spinningKickCooldown;
    p.spinningKickDir = stats.spinningKickOmnidirectional
      ? getLookDirection(p.yaw, p.pitch)
      : getForwardXZ(p.yaw);
    p.isWallRunning = false;

    for (const bot of sim.bots) {
      bot.hitByCurrentDash = false;
    }
    events.onSpinningKick?.();
  }

  // Bast's Descent (Q)
  if (
    input.ultPressed &&
    p.ultCharge >= stats.ultEnergyCost &&
    p.ultStartupTimer <= 0 &&
    p.spiritRendActiveTimer <= 0
  ) {
    p.ultCharge = settings.infiniteUltimate ? stats.ultEnergyCost : 0;
    p.ultStartupTimer = stats.ultStartupTime;
    p.ultPendingOrigin = { ...p.pos };
    p.ultPendingYaw = p.yaw;
    p.spinningKickActiveTimer = 0;
    events.onUltimate?.();
  }

  // Team-Up (Dimensional Shortcut or Gamma Armor manual test)
  if (input.teamUpPressed && p.teamUpCooldown <= 0) {
    if (stats.defaultTeamUp === 'dimensional_shortcut') {
      const targetSample = p.history[0];
      if (targetSample) {
        const oldPos = { ...p.pos };
        p.pos = { ...targetSample.pos };
        p.vel = { x: 0, y: 0, z: 0 };
        p.bonusHp = Math.min(
          stats.spiritRendMaxBonusHp,
          p.bonusHp + stats.dimensionalBonusHp
        );
        p.teamUpCooldown = settings.instantCooldowns ? 0 : stats.dimensionalCooldown;

        sim.bursts.push({
          id: sim.nextEntityId++,
          kind: 'dimensional_boom',
          pos: { ...oldPos },
          yaw: 0,
          pitch: 0,
          radius: stats.dimensionalExplodeRadius,
          age: 0,
          maxAge: 0.45,
        });

        let marked = 0;
        for (const bot of sim.bots) {
          if (!bot.alive) continue;
          if (
            sphereVsCapsule(
              oldPos,
              stats.dimensionalExplodeRadius,
              bot.pos,
              LUNA_SNOW_STATS.capsuleRadius,
              LUNA_SNOW_STATS.capsuleHeight
            )
          ) {
            bot.vibraniumMarkRemaining = stats.vibraniumMarkDuration;
            marked++;
            applyDamageToBot(sim, bot, 40, stats, events);
          }
        }
        if (marked > 0) events.onMarksApplied?.(marked);
        events.onTeamUp?.();
      }
    } else if (stats.defaultTeamUp === 'gamma_armor') {
      p.gammaArmorActiveTimer = 3.0;
      p.bonusHp = Math.max(p.bonusHp, stats.gammaShieldHp);
      p.teamUpCooldown = settings.instantCooldowns ? 0 : stats.gammaCooldown;
      events.onTeamUp?.();
    }
  }

  // 4. Advance Bots (before swept dash check or concurrently)
  stepBots(sim, dt, settings);

  // 5. Advance Projectiles (Spear Toss 60 m/s)
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const proj = sim.projectiles[i];
    proj.age += dt;
    const prevPos = { ...proj.pos };
    proj.vel.y -= stats.spearGravity * dt;
    const nextPos: Vec3 = {
      x: proj.pos.x + proj.vel.x * dt,
      y: proj.pos.y + proj.vel.y * dt,
      z: proj.pos.z + proj.vel.z * dt,
    };

    let impacted = false;
    let impactPoint = nextPos;

    // Floor impact
    if (nextPos.y <= 0.05) {
      impacted = true;
      impactPoint = { x: nextPos.x, y: 0.05, z: nextPos.z };
    }

    // Arena wall / block impact
    if (!impacted) {
      if (
        Math.abs(nextPos.x) >= ARENA_HALF - 0.1 ||
        Math.abs(nextPos.z) >= ARENA_HALF - 0.1
      ) {
        impacted = true;
      } else {
        for (const box of ARENA_BLOCKS) {
          if (
            nextPos.x >= box.minX &&
            nextPos.x <= box.maxX &&
            nextPos.y >= box.minY &&
            nextPos.y <= box.maxY &&
            nextPos.z >= box.minZ &&
            nextPos.z <= box.maxZ
          ) {
            impacted = true;
            break;
          }
        }
      }
    }

    // Direct hit on Luna Snow
    if (!impacted) {
      for (const bot of sim.bots) {
        if (!bot.alive) continue;
        const directHit = sweptSphereVsCapsule(
          prevPos,
          nextPos,
          0.25,
          bot.pos,
          LUNA_SNOW_STATS.capsuleRadius,
          LUNA_SNOW_STATS.capsuleHeight
        );
        if (directHit.hit) {
          impacted = true;
          break;
        }
      }
    }

    if (impacted || proj.age > 3.0) {
      detonateSpear(sim, impactPoint, stats, events);
      sim.projectiles.splice(i, 1);
    } else {
      proj.pos = nextPos;
    }
  }

  // 6. Player Movement & Active Ability Resolution
  const prevPlayerPos = { ...p.pos };

  if (p.ultStartupTimer > 0) {
    p.ultStartupTimer -= dt;
    // Slight forward pounce during Bast's Descent startup
    const fwd = getForwardXZ(p.ultPendingYaw);
    p.vel.x = fwd.x * 6;
    p.vel.z = fwd.z * 6;
    p.vel.y = p.ultStartupTimer > stats.ultStartupTime * 0.5 ? 5 : -8;

    p.pos.x += p.vel.x * dt;
    p.pos.y += p.vel.y * dt;
    p.pos.z += p.vel.z * dt;

    if (p.ultStartupTimer <= 0) {
      p.ultStartupTimer = 0;
      sim.bursts.push({
        id: sim.nextEntityId++,
        kind: 'ult_wave',
        pos: { ...p.pos },
        yaw: p.ultPendingYaw,
        pitch: 0,
        radius: stats.ultLength,
        age: 0,
        maxAge: 0.65,
      });

      let marked = 0;
      let killedAny = false;
      for (const bot of sim.bots) {
        if (!bot.alive) continue;
        if (
          bastDescentHitCheck(
            p.pos,
            p.ultPendingYaw,
            stats.ultLength,
            stats.ultWidth,
            stats.ultHeight,
            stats.ultAngleDeg,
            bot.pos,
            LUNA_SNOW_STATS.capsuleRadius,
            LUNA_SNOW_STATS.capsuleHeight
          )
        ) {
          bot.vibraniumMarkRemaining = stats.vibraniumMarkDuration;
          marked++;
          const killed = applyDamageToBot(sim, bot, stats.ultDamage, stats, events);
          if (killed) killedAny = true;
        }
      }
      // Bast's Descent always refreshes Spirit Rend
      p.spiritRendCooldown = 0;
      if (marked > 0) events.onMarksApplied?.(marked);
      if (!killedAny) {
        events.onHitMarker?.('mark_reset', 'BAST RESET!');
      }
    }
  } else if (p.spiritRendActiveTimer > 0) {
    const stepDt = Math.min(dt, p.spiritRendActiveTimer);
    p.spiritRendActiveTimer -= dt;
    p.vel.x = p.spiritRendDir.x * stats.spiritRendSpeed;
    p.vel.y = p.spiritRendDir.y * stats.spiritRendSpeed;
    p.vel.z = p.spiritRendDir.z * stats.spiritRendSpeed;

    p.pos.x += p.vel.x * stepDt;
    p.pos.y += p.vel.y * stepDt;
    p.pos.z += p.vel.z * stepDt;

    // Swept capsule collision against all bots (zero tunneling at 50 m/s!)
    const prevCenter: Vec3 = {
      x: prevPlayerPos.x,
      y: prevPlayerPos.y + stats.capsuleHeight * 0.5,
      z: prevPlayerPos.z,
    };
    const nextCenter: Vec3 = {
      x: p.pos.x,
      y: p.pos.y + stats.capsuleHeight * 0.5,
      z: p.pos.z,
    };

    sim.trails.push({
      id: sim.nextEntityId++,
      start: prevCenter,
      end: nextCenter,
      kind: 'spirit_rend',
      age: 0,
      maxAge: 0.25,
    });

    for (const bot of sim.bots) {
      if (!bot.alive || bot.hitByCurrentDash) continue;
      const sweep = sweptSphereVsCapsule(
        prevCenter,
        nextCenter,
        stats.spiritRendTunnelRadius,
        bot.pos,
        LUNA_SNOW_STATS.capsuleRadius,
        LUNA_SNOW_STATS.capsuleHeight
      );
      if (sweep.hit) {
        bot.hitByCurrentDash = true;
        const wasMarked = bot.vibraniumMarkRemaining > 0;
        if (wasMarked) {
          bot.vibraniumMarkRemaining = 0;
          p.spiritRendHitMarkedInDash = true;
          p.spiritRendCooldown = 0;
          p.bonusHp = Math.min(
            stats.spiritRendMaxBonusHp,
            p.bonusHp + stats.spiritRendBonusHp
          );
          p.outOfCombatTimer = 0;
          sim.bursts.push({
            id: sim.nextEntityId++,
            kind: 'dash_reset',
            pos: { x: bot.pos.x, y: bot.pos.y + 1.1, z: bot.pos.z },
            yaw: 0,
            pitch: 0,
            radius: 1.8,
            age: 0,
            maxAge: 0.35,
          });
        }

        const killed = applyDamageToBot(
          sim,
          bot,
          stats.spiritRendDamage,
          stats,
          events
        );
        if (!killed) {
          events.onHitMarker?.(
            wasMarked ? 'mark_reset' : 'normal',
            wasMarked ? 'RESET!' : 'UNMARKED'
          );
        }
      }
    }

    if (p.spiritRendActiveTimer <= 0) {
      p.spiritRendActiveTimer = 0;
      p.vel.x *= 0.22;
      p.vel.y *= 0.22;
      p.vel.z *= 0.22;
      p.lastDashEndTimeSec = sim.elapsedTime;
      p.lastDashWasReset = p.spiritRendHitMarkedInDash;
      events.onDashEnd?.(p.spiritRendHitMarkedInDash);
    }
  } else if (p.spinningKickActiveTimer > 0) {
    const stepDt = Math.min(dt, p.spinningKickActiveTimer);
    p.spinningKickActiveTimer -= dt;
    p.vel.x = p.spinningKickDir.x * stats.spinningKickSpeed;
    p.vel.y = stats.spinningKickOmnidirectional
      ? p.spinningKickDir.y * stats.spinningKickSpeed
      : 0;
    p.vel.z = p.spinningKickDir.z * stats.spinningKickSpeed;

    p.pos.x += p.vel.x * stepDt;
    p.pos.y += p.vel.y * stepDt;
    p.pos.z += p.vel.z * stepDt;

    const prevCenter: Vec3 = {
      x: prevPlayerPos.x,
      y: prevPlayerPos.y + stats.capsuleHeight * 0.5,
      z: prevPlayerPos.z,
    };
    const nextCenter: Vec3 = {
      x: p.pos.x,
      y: p.pos.y + stats.capsuleHeight * 0.5,
      z: p.pos.z,
    };

    sim.trails.push({
      id: sim.nextEntityId++,
      start: prevCenter,
      end: nextCenter,
      kind: 'spinning_kick',
      age: 0,
      maxAge: 0.3,
    });

    let marked = 0;
    let killedAny = false;
    for (const bot of sim.bots) {
      if (!bot.alive || bot.hitByCurrentDash) continue;
      const sweep = sweptSphereVsCapsule(
        prevCenter,
        nextCenter,
        stats.spinningKickRadius,
        bot.pos,
        LUNA_SNOW_STATS.capsuleRadius,
        LUNA_SNOW_STATS.capsuleHeight
      );
      if (sweep.hit) {
        bot.hitByCurrentDash = true;
        bot.vibraniumMarkRemaining = stats.vibraniumMarkDuration;
        marked++;
        const killed = applyDamageToBot(
          sim,
          bot,
          stats.spinningKickDamage,
          stats,
          events
        );
        if (killed) killedAny = true;
      }
    }
    if (marked > 0) {
      events.onMarksApplied?.(marked);
      if (!killedAny) events.onHitMarker?.('normal', 'KICK MARK!');
    }

    if (p.spinningKickActiveTimer <= 0) {
      p.spinningKickActiveTimer = 0;
      p.vel.x *= 0.35;
      p.vel.z *= 0.35;
    }
  } else {
    // Standard movement + Subtle Step Wall-Crawl (10 m/s)
    const fwd = getForwardXZ(p.yaw);
    const right = getRightXZ(p.yaw);
    let wishX = fwd.x * input.moveForward + right.x * input.moveRight;
    let wishZ = fwd.z * input.moveForward + right.z * input.moveRight;
    const wishLen = Math.sqrt(wishX * wishX + wishZ * wishZ);
    if (wishLen > 1e-4) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    // Engage Subtle Step wall-climb from ground OR mid-air when holding Jump near a wall
    const pressingTowardWall =
      p.wallNormal !== null && wishX * p.wallNormal.x + wishZ * p.wallNormal.z < -0.15;
    const canWallRun =
      p.wallNormal !== null &&
      p.wallDetachCooldown <= 0 &&
      input.jumpHeld &&
      (wishLen > 0.05 || !p.grounded || pressingTowardWall);

    if (canWallRun && p.wallNormal) {
      if (!p.isWallRunning) {
        events.onWallLatch?.();
      }
      p.isWallRunning = true;
      p.grounded = false;
      p.doubleJumpAvailable = true;
      p.doubleJumpCooldown = 0;

      const n = p.wallNormal;
      const dot = wishX * n.x + wishZ * n.z;
      const tangX = wishX - dot * n.x;
      const tangZ = wishZ - dot * n.z;
      const tLen = Math.sqrt(tangX * tangX + tangZ * tangZ);
      const climbDir =
        tLen > 1e-4 ? { x: tangX / tLen, z: tangZ / tLen } : { x: 0, z: 0 };

      // Climb straight up at 10 m/s when pushing into the wall or looking up, or run laterally along it
      const intoWallAmount = Math.max(0, -dot);
      const lateralSpeed = stats.wallRunSpeed * clamp(tLen, 0, 1);
      p.vel.x = climbDir.x * lateralSpeed - n.x * 3.0;
      p.vel.z = climbDir.z * lateralSpeed - n.z * 3.0;

      const verticalClimb =
        intoWallAmount > 0.25 || wishLen < 0.05
          ? stats.wallRunSpeed * clamp(0.85 + Math.sin(p.pitch) * 0.35, 0.5, 1.0)
          : clamp(Math.sin(p.pitch) * stats.wallRunSpeed + 5.2, -2.5, stats.wallRunSpeed);
      p.vel.y = verticalClimb;

      // Auto-mantle onto ledge when reaching top of climbable block
      if (p.wallTopY !== null && p.pos.y >= p.wallTopY - 0.35 && p.vel.y > 0) {
        p.pos.y = p.wallTopY + 0.03;
        p.pos.x -= n.x * 0.45;
        p.pos.z -= n.z * 0.45;
        p.vel.y = 3.2;
        p.isWallRunning = false;
      }
    } else {
      if (p.isWallRunning && !input.jumpHeld) {
        // Detaching from wall preserves secondary Double Jump & prevents instant re-latch!
        p.vel.y = Math.max(p.vel.y, stats.jumpVelocity * 0.72);
        if (p.wallNormal) {
          p.vel.x += p.wallNormal.x * 4.5;
          p.vel.z += p.wallNormal.z * 4.5;
        }
        p.doubleJumpAvailable = true;
        p.wallDetachCooldown = 0.18;
      }
      p.isWallRunning = false;

      const accel = p.grounded ? 65.0 : 32.0;
      const targetVx = wishX * stats.walkSpeed;
      const targetVz = wishZ * stats.walkSpeed;
      p.vel.x += (targetVx - p.vel.x) * Math.min(1, accel * dt);
      p.vel.z += (targetVz - p.vel.z) * Math.min(1, accel * dt);

      if (input.jumpPressed) {
        if (p.grounded) {
          p.vel.y = stats.jumpVelocity;
          p.grounded = false;
          p.doubleJumpAvailable = true;
          events.onJump?.(false);
        } else if (p.doubleJumpAvailable && p.doubleJumpCooldown <= 0) {
          p.vel.y = stats.jumpVelocity * 1.04;
          p.vel.x += wishX * 2.4;
          p.vel.z += wishZ * 2.4;
          p.doubleJumpAvailable = false;
          p.doubleJumpCooldown = stats.doubleJumpCooldown;
          p.doubleJumpFlipTimer = 0.42;
          sim.bursts.push({
            id: sim.nextEntityId++,
            kind: 'dash_reset',
            pos: { x: p.pos.x, y: p.pos.y + 0.15, z: p.pos.z },
            yaw: 0,
            pitch: 0,
            radius: 1.0,
            age: 0,
            maxAge: 0.25,
          });
          events.onJump?.(true);
        }
      }

      p.vel.y -= stats.gravity * dt;
    }

    p.pos.x += p.vel.x * dt;
    p.pos.y += p.vel.y * dt;
    p.pos.z += p.vel.z * dt;
  }

  // 7. Arena collision & wall detection
  const resolved = resolveArenaCollision(
    p.pos,
    p.vel,
    stats.capsuleRadius,
    stats.capsuleHeight,
    ARENA_BLOCKS,
    ARENA_HALF - 0.25
  );
  p.pos = resolved.pos;
  p.vel = resolved.vel;
  p.grounded = resolved.grounded;
  p.wallNormal = resolved.wallNormal;
  p.wallTopY = resolved.wallTopY;
  if (p.grounded) {
    p.doubleJumpAvailable = true;
    p.isWallRunning = false;
  }
}
