import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import {
  HeroModelWrapper,
  HeroPoseState,
  StylizedBlackPantherMesh,
} from '../../assets/CharacterModelLoader';
import {
  horizontalFovToVerticalFov,
  mouseDeltaToRadians,
} from '../../config/sensitivity';
import { ARENA_BLOCKS, ARENA_HALF } from '../../engine/arenaGeometry';
import { soundFX } from '../../engine/audio';
import { clamp, Vec3 } from '../../engine/collision';
import {
  SimEvents,
  SimInputState,
  SimulationState,
  createSimulation,
  getLookDirection,
  getRightXZ,
  stepSimulation,
} from '../../engine/simulation';
import { getEffectiveStats, useTrainerStore } from '../../store/useTrainerStore';
import { VFXLayer } from '../vfx/VFXLayer';
import { Arena } from './Arena';
import { LunaSnowBot } from './LunaSnowBot';

const FIXED_DT = 1 / 120;

/**
 * Raycasts from camera position along look direction to find world aim target
 * (used for authentic Marvel Rivals third-person crosshair parallax).
 */
function raycastAimPoint(
  origin: Vec3,
  dir: Vec3,
  sim: SimulationState,
  maxDist = 60
): Vec3 {
  let bestT = maxDist;

  // Floor plane y = 0
  if (dir.y < -1e-4 && origin.y > 0) {
    const tFloor = -origin.y / dir.y;
    if (tFloor > 1.5 && tFloor < bestT) bestT = tFloor;
  }

  // Bot spheres (approximate center of mass)
  for (const bot of sim.bots) {
    if (!bot.alive) continue;
    const cx = bot.pos.x;
    const cy = bot.pos.y + 1.05;
    const cz = bot.pos.z;
    const ocX = origin.x - cx;
    const ocY = origin.y - cy;
    const ocZ = origin.z - cz;
    const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
    const c = ocX * ocX + ocY * ocY + ocZ * ocZ - 0.72 * 0.72;
    const disc = b * b - c;
    if (disc >= 0) {
      const t = -b - Math.sqrt(disc);
      if (t > 1.5 && t < bestT) bestT = t;
    }
  }

  // Arena outer walls
  if (Math.abs(dir.x) > 1e-4) {
    const wx = dir.x > 0 ? ARENA_HALF : -ARENA_HALF;
    const tx = (wx - origin.x) / dir.x;
    if (tx > 1.5 && tx < bestT) bestT = tx;
  }
  if (Math.abs(dir.z) > 1e-4) {
    const wz = dir.z > 0 ? ARENA_HALF : -ARENA_HALF;
    const tz = (wz - origin.z) / dir.z;
    if (tz > 1.5 && tz < bestT) bestT = tz;
  }

  // Arena blocks (slab method)
  for (const box of ARENA_BLOCKS) {
    let tmin = 0;
    let tmax = bestT;
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    const tx1 = (box.minX - origin.x) * invX;
    const tx2 = (box.maxX - origin.x) * invX;
    tmin = Math.max(tmin, Math.min(tx1, tx2));
    tmax = Math.min(tmax, Math.max(tx1, tx2));

    const ty1 = (box.minY - origin.y) * invY;
    const ty2 = (box.maxY - origin.y) * invY;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));

    const tz1 = (box.minZ - origin.z) * invZ;
    const tz2 = (box.maxZ - origin.z) * invZ;
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));

    if (tmax >= tmin && tmin > 1.5 && tmin < bestT) {
      bestT = tmin;
    }
  }

  return {
    x: origin.x + dir.x * bestT,
    y: origin.y + dir.y * bestT,
    z: origin.z + dir.z * bestT,
  };
}

/**
 * Computes spring-arm camera position behind & right of Black Panther without clipping walls.
 */
function computeThirdPersonCamera(
  playerPos: Vec3,
  yaw: number,
  pitch: number
): { camPos: Vec3; lookDir: Vec3 } {
  const lookDir = getLookDirection(yaw, pitch);
  const right = getRightXZ(yaw);
  const pivot: Vec3 = {
    x: playerPos.x + right.x * 0.65,
    y: playerPos.y + 1.58,
    z: playerPos.z + right.z * 0.65,
  };

  let distBack = 3.7;
  // Prevent camera clipping through arena floor or outer walls
  const backDir = { x: -lookDir.x, y: -lookDir.y, z: -lookDir.z };
  if (backDir.y < -1e-4) {
    const tGround = (0.35 - pivot.y) / backDir.y;
    if (tGround > 0 && tGround < distBack) distBack = tGround;
  }
  if (Math.abs(backDir.x) > 1e-4) {
    const limitX = backDir.x > 0 ? ARENA_HALF - 0.4 : -ARENA_HALF + 0.4;
    const tx = (limitX - pivot.x) / backDir.x;
    if (tx > 0 && tx < distBack) distBack = tx;
  }
  if (Math.abs(backDir.z) > 1e-4) {
    const limitZ = backDir.z > 0 ? ARENA_HALF - 0.4 : -ARENA_HALF + 0.4;
    const tz = (limitZ - pivot.z) / backDir.z;
    if (tz > 0 && tz < distBack) distBack = tz;
  }

  return {
    camPos: {
      x: pivot.x + backDir.x * distBack,
      y: Math.max(0.35, pivot.y + backDir.y * distBack + 0.12),
      z: pivot.z + backDir.z * distBack,
    },
    lookDir,
  };
}

export function TrainerWorld() {
  const activeDrill = useTrainerStore((s) => s.activeDrill);
  const drillResetNonce = useTrainerStore((s) => s.drillResetNonce);
  const settings = useTrainerStore((s) => s.settings);
  const customModels = useTrainerStore((s) => s.customModels);

  const { camera, gl, size } = useThree();
  const stats = getEffectiveStats(settings);

  const simRef = useRef<SimulationState>(
    createSimulation(activeDrill, stats, settings.botHpOverride)
  );
  const bpGroupRef = useRef<THREE.Group>(null);
  const bpPoseRef = useRef<HeroPoseState>('idle');
  const bpCunningRef = useRef<boolean>(false);
  const accumRef = useRef<number>(0);
  const hudSyncAccumRef = useRef<number>(0);
  const lastStatusTextRef = useRef<string>('');
  const lastHitMarkerRef = useRef<{
    type: 'none' | 'normal' | 'mark_reset' | 'kill';
    at: number;
  }>({ type: 'none', at: 0 });

  // Input buffers
  const keysHeldRef = useRef<Set<string>>(new Set());
  const queuedActionsRef = useRef({
    jumpPressed: false,
    lmbPressed: false,
    rmbPressed: false,
    shiftPressed: false,
    kickPressed: false,
    ultPressed: false,
    teamUpPressed: false,
  });

  // Sync audio preferences
  useEffect(() => {
    soundFX.enabled = settings.audioEnabled;
    soundFX.volume = settings.audioVolume;
  }, [settings.audioEnabled, settings.audioVolume]);

  // Reset simulation on drill switch / reset button / R key
  useEffect(() => {
    const s = useTrainerStore.getState();
    const st = getEffectiveStats(s.settings);
    simRef.current = createSimulation(
      s.activeDrill,
      st,
      s.settings.botHpOverride
    );
    lastStatusTextRef.current = '';
  }, [activeDrill, drillResetNonce, settings.patchPreset, settings.botHpOverride]);

  // Update Three.js vertical FOV to match Marvel Rivals 90 deg 16:9 horizontal FOV
  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (!persp.isPerspectiveCamera) return;
    const aspect = size.width / Math.max(1, size.height);
    persp.fov = horizontalFovToVerticalFov(settings.hFovDeg, aspect);
    persp.updateProjectionMatrix();
  }, [camera, size.width, size.height, settings.hFovDeg]);

  // Pointer Lock + Mouse Look + Keybinds
  useEffect(() => {
    const canvas = gl.domElement;

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      useTrainerStore.getState().setPointerLocked(locked);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      const s = useTrainerStore.getState().settings;
      const { dYaw, dPitch } = mouseDeltaToRadians(
        e.movementX,
        e.movementY,
        s.sensX,
        s.sensY
      );
      const player = simRef.current.player;
      player.yaw += dYaw;
      player.pitch = clamp(player.pitch + dPitch, -1.35, 1.35);
    };

    const handleMouseDown = (e: MouseEvent) => {
      const store = useTrainerStore.getState();
      if (store.activeModal !== 'none') return;

      if (document.pointerLockElement !== canvas) {
        try {
          const promise = canvas.requestPointerLock({
            unadjustedMovement: store.settings.rawMouseInput,
          } as unknown as PointerLockOptions) as unknown as Promise<void> | undefined;
          if (promise && typeof promise.catch === 'function') {
            promise.catch(() => canvas.requestPointerLock());
          }
        } catch {
          canvas.requestPointerLock();
        }
        return;
      }

      if (e.button === 0) queuedActionsRef.current.lmbPressed = true;
      if (e.button === 2) queuedActionsRef.current.rmbPressed = true;
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const store = useTrainerStore.getState();
      if (e.code === 'Tab') {
        e.preventDefault();
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        store.setActiveModal(store.activeModal === 'settings' ? 'none' : 'settings');
        return;
      }
      if (store.activeModal !== 'none') return;

      const kb = store.settings.keybinds;
      if (!e.repeat) {
        if (e.code === kb.jump) queuedActionsRef.current.jumpPressed = true;
        if (e.code === kb.spiritRend) queuedActionsRef.current.shiftPressed = true;
        if (e.code === kb.spinningKick) queuedActionsRef.current.kickPressed = true;
        if (e.code === kb.ultimate) queuedActionsRef.current.ultPressed = true;
        if (e.code === kb.teamUp) queuedActionsRef.current.teamUpPressed = true;
        if (e.code === kb.resetDrill) store.triggerDrillReset();
      }
      keysHeldRef.current.add(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const handleBlur = () => {
      keysHeldRef.current.clear();
    };

    document.addEventListener('pointerlockchange', handlePointerLockChange);
    document.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      document.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mousedown', handleMouseDown);
      canvas.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [gl]);

  // 120Hz Fixed-Timestep Simulation + Camera Rig + Throttled HUD Sync
  useFrame((_, rawDelta) => {
    const store = useTrainerStore.getState();
    const sim = simRef.current;
    const currentStats = getEffectiveStats(store.settings);

    const frameDt = Math.min(0.05, rawDelta) * store.settings.timeScale;
    accumRef.current += frameDt;

    const held = keysHeldRef.current;
    const kb = store.settings.keybinds;
    const moveForward =
      (held.has(kb.forward) ? 1 : 0) - (held.has(kb.backward) ? 1 : 0);
    const moveRight = (held.has(kb.right) ? 1 : 0) - (held.has(kb.left) ? 1 : 0);

    const { camPos, lookDir } = computeThirdPersonCamera(
      sim.player.pos,
      sim.player.yaw,
      sim.player.pitch
    );
    const aimTargetWorld = raycastAimPoint(camPos, lookDir, sim);

    const events: SimEvents = {
      onSpearThrow: () => soundFX.playSpearThrow(),
      onSpearImpact: (n) => soundFX.playSpearImpact(n),
      onDashStart: () => soundFX.playDashStart(),
      onDashEnd: (reset) => {
        store.recordDashResult(reset);
        if (reset) soundFX.playDashReset();
        else soundFX.playDashWhiff();
      },
      onSpinningKick: () => soundFX.playSpinningKick(),
      onClawSlash: (hit) => soundFX.playClawSlash(hit),
      onUltimate: () => soundFX.playUltimate(),
      onTeamUp: () => soundFX.playTeamUp(),
      onJump: (isDouble) => soundFX.playJump(isDouble),
      onWallLatch: () => soundFX.playWallLatch(),
      onMarksApplied: (n) => store.recordMarksApplied(n),
      on180Flick: (ms, err) => store.record180Flick(ms, err),
      onBotKilled: (ttk) => {
        soundFX.playKill();
        store.recordKill(ttk);
      },
      onHitMarker: (type, text) => {
        lastHitMarkerRef.current = { type, at: performance.now() };
        if (text) lastStatusTextRef.current = text;
      },
    };

    const paused = store.activeModal !== 'none';
    if (!paused) {
      let steps = 0;
      while (accumRef.current >= FIXED_DT && steps < 10) {
        const qa = queuedActionsRef.current;
        const input: SimInputState = {
          moveForward,
          moveRight,
          jumpHeld: held.has(kb.jump),
          jumpPressed: qa.jumpPressed,
          lmbPressed: qa.lmbPressed,
          rmbPressed: qa.rmbPressed,
          shiftPressed: qa.shiftPressed,
          kickPressed: qa.kickPressed,
          ultPressed: qa.ultPressed,
          teamUpPressed: qa.teamUpPressed,
          aimTargetWorld,
        };
        // Consume one-shot triggers on first substep
        qa.jumpPressed = false;
        qa.lmbPressed = false;
        qa.rmbPressed = false;
        qa.shiftPressed = false;
        qa.kickPressed = false;
        qa.ultPressed = false;
        qa.teamUpPressed = false;

        stepSimulation(
          sim,
          input,
          currentStats,
          {
            instantCooldowns: store.settings.instantCooldowns,
            infiniteUltimate: store.settings.infiniteUltimate,
            botHpOverride: store.settings.botHpOverride,
            botSpeedMultiplier: store.settings.botSpeedMultiplier,
          },
          events,
          FIXED_DT
        );
        accumRef.current -= FIXED_DT;
        steps++;
      }
    }

    // Update Black Panther Mesh transform & pose
    const p = sim.player;
    if (bpGroupRef.current) {
      bpGroupRef.current.position.set(p.pos.x, p.pos.y, p.pos.z);
      if (p.isWallRunning && p.wallNormal) {
        // Face directly into the climbable wall during Subtle Step
        bpGroupRef.current.rotation.y = Math.atan2(p.wallNormal.x, p.wallNormal.z);
      } else {
        bpGroupRef.current.rotation.y = p.yaw;
      }
    }
    const planarSpeed = Math.hypot(p.vel.x, p.vel.z);
    bpPoseRef.current =
      p.ultStartupTimer > 0
        ? 'ult'
        : p.spiritRendActiveTimer > 0
          ? 'dash'
          : p.spinningKickActiveTimer > 0
            ? 'kick'
            : p.isWallRunning
              ? 'wallrun'
              : p.doubleJumpFlipTimer > 0
                ? 'double_jump'
                : !p.grounded
                  ? 'jump'
                  : planarSpeed > 0.35
                    ? 'run'
                    : 'idle';
    bpCunningRef.current = p.hp + p.shieldHp < currentStats.cunningThresholdHp;

    // Position third-person camera + subtle FOV punch during Spirit Rend
    const camAfter = computeThirdPersonCamera(p.pos, p.yaw, p.pitch);
    camera.position.set(camAfter.camPos.x, camAfter.camPos.y, camAfter.camPos.z);
    camera.lookAt(
      camAfter.camPos.x + camAfter.lookDir.x * 20,
      camAfter.camPos.y + camAfter.lookDir.y * 20,
      camAfter.camPos.z + camAfter.lookDir.z * 20
    );

    const persp = camera as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera) {
      const aspect = size.width / Math.max(1, size.height);
      const targetHFov =
        p.spiritRendActiveTimer > 0 ? store.settings.hFovDeg + 9 : store.settings.hFovDeg;
      const targetVFov = horizontalFovToVerticalFov(targetHFov, aspect);
      if (Math.abs(persp.fov - targetVFov) > 0.05) {
        persp.fov += (targetVFov - persp.fov) * 0.35;
        persp.updateProjectionMatrix();
      }
    }

    // Throttled HUD sync (~25Hz)
    hudSyncAccumRef.current += rawDelta;
    if (hudSyncAccumRef.current >= 0.04) {
      hudSyncAccumRef.current = 0;
      const markedCount = sim.bots.filter(
        (b) => b.alive && b.vibraniumMarkRemaining > 0
      ).length;
      store.updateHud({
        hp: p.hp,
        shieldHp: p.shieldHp,
        bonusHp: Math.round(p.bonusHp),
        maxBaseHp: currentStats.baseHp,
        maxShieldHp: currentStats.shieldHp,
        spearCharges: p.spearCharges,
        spearMaxCharges: currentStats.spearCharges,
        spearRechargeProgress:
          p.spearCharges >= currentStats.spearCharges
            ? 1
            : p.spearRechargeTimer / currentStats.spearCooldown,
        spearCooldownRemaining:
          p.spearCharges >= currentStats.spearCharges
            ? 0
            : Math.max(0, currentStats.spearCooldown - p.spearRechargeTimer),
        spiritRendCooldown: p.spiritRendCooldown,
        spiritRendMaxCooldown: currentStats.spiritRendCooldown,
        spinningKickCooldown: p.spinningKickCooldown,
        spinningKickMaxCooldown: currentStats.spinningKickCooldown,
        ultCharge: p.ultCharge,
        ultReady: p.ultCharge >= currentStats.ultEnergyCost,
        teamUpCooldown: p.teamUpCooldown,
        teamUpActive: p.gammaArmorActiveTimer > 0,
        cunningActive: bpCunningRef.current,
        isWallRunning: p.isWallRunning,
        isAirborne: !p.grounded,
        doubleJumpReady: p.doubleJumpAvailable && p.doubleJumpCooldown <= 0,
        isDashing: p.spiritRendActiveTimer > 0,
        isKicking: p.spinningKickActiveTimer > 0,
        activeMarksCount: markedCount,
        lastHitMarkerType: lastHitMarkerRef.current.type,
        lastHitMarkerAt: lastHitMarkerRef.current.at,
        lastDashStatusText: lastStatusTextRef.current,
      });
    }
  });

  const botCount = simRef.current.bots.length;

  return (
    <>
      <color attach="background" args={['#07060b']} />
      <fog attach="fog" args={['#07060b', 28, 70]} />

      <ambientLight intensity={0.65} color="#cbd5e1" />
      <directionalLight
        position={[14, 24, 14]}
        intensity={1.7}
        color="#f5e6ff"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
      />
      <pointLight position={[0, 8, -4]} intensity={25} distance={30} color="#9d4edd" />

      <Arena />

      {/* Black Panther (Player) */}
      <group ref={bpGroupRef}>
        <HeroModelWrapper
          customUrl={customModels.blackPanther}
          targetHeight={stats.capsuleHeight}
          poseRef={bpPoseRef}
          flip180={customModels.blackPantherFlip180}
          fallback={
            <StylizedBlackPantherMesh
              poseRef={bpPoseRef}
              cunningRef={bpCunningRef}
            />
          }
        />
        {settings.showHitboxes && (
          <mesh position={[0, stats.capsuleHeight * 0.5, 0]}>
            <sphereGeometry args={[stats.spiritRendTunnelRadius, 12, 12]} />
            <meshBasicMaterial color="#c77dff" wireframe transparent opacity={0.35} />
          </mesh>
        )}
      </group>

      {/* Luna Snow Target Bots */}
      {Array.from({ length: botCount }).map((_, idx) => (
        <LunaSnowBot
          key={`${activeDrill}-${drillResetNonce}-${idx}`}
          botIndex={idx}
          simRef={simRef}
          customModelUrl={customModels.lunaSnow}
          flip180={customModels.lunaSnowFlip180}
          showHitboxes={settings.showHitboxes}
        />
      ))}

      <VFXLayer simRef={simRef} />

      <EffectComposer>
        <Bloom
          intensity={0.55}
          luminanceThreshold={0.9}
          luminanceSmoothing={0.25}
          mipmapBlur
        />
      </EffectComposer>
    </>
  );
}
