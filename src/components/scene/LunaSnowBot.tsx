import { useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  HeroModelWrapper,
  HeroPoseState,
  StylizedLunaSnowMesh,
} from '../../assets/CharacterModelLoader';
import { LUNA_SNOW_STATS } from '../../config/heroStats';
import { SimulationState } from '../../engine/simulation';

interface LunaSnowBotProps {
  botIndex: number;
  simRef: React.MutableRefObject<SimulationState>;
  customModelUrl: string | null;
  flip180: boolean;
  showHitboxes: boolean;
}

export function LunaSnowBot({
  botIndex,
  simRef,
  customModelUrl,
  flip180,
  showHitboxes,
}: LunaSnowBotProps) {
  const rootRef = useRef<THREE.Group>(null);
  const markGroupRef = useRef<THREE.Group>(null);
  const hpFillRef = useRef<HTMLDivElement>(null);
  const hpTextRef = useRef<HTMLSpanElement>(null);
  const markBadgeRef = useRef<HTMLDivElement>(null);

  const [isSkating, setIsSkating] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);
  const [alive, setAlive] = useState(true);
  const poseRef = useRef<HeroPoseState>('idle');

  useFrame((state) => {
    const bot = simRef.current.bots[botIndex];
    if (!bot) return;

    if (bot.alive !== alive) setAlive(bot.alive);
    if (bot.isSkating !== isSkating) setIsSkating(bot.isSkating);
    const flashing = bot.hitFlashTimer > 0;
    if (flashing !== hitFlash) setHitFlash(flashing);

    poseRef.current = bot.isSkating
      ? 'skate'
      : Math.abs(bot.vel.x) + Math.abs(bot.vel.z) > 0.2
        ? 'run'
        : 'idle';

    if (rootRef.current) {
      rootRef.current.visible = bot.alive;
      rootRef.current.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
      rootRef.current.rotation.y = bot.yaw;
    }

    if (markGroupRef.current) {
      const marked = bot.alive && bot.vibraniumMarkRemaining > 0;
      markGroupRef.current.visible = marked;
      if (marked) {
        markGroupRef.current.rotation.y = state.clock.elapsedTime * 3.5;
        const pulse = 1 + Math.sin(state.clock.elapsedTime * 10) * 0.08;
        markGroupRef.current.scale.setScalar(pulse);
      }
    }

    if (hpFillRef.current) {
      const pct = Math.max(0, Math.min(100, (bot.hp / bot.maxHp) * 100));
      hpFillRef.current.style.width = `${pct}%`;
    }
    if (hpTextRef.current) {
      hpTextRef.current.textContent = `${Math.ceil(bot.hp)}`;
    }
    if (markBadgeRef.current) {
      markBadgeRef.current.style.opacity = bot.vibraniumMarkRemaining > 0 ? '1' : '0';
    }
  });

  return (
    <group ref={rootRef}>
      <HeroModelWrapper
        customUrl={customModelUrl}
        targetHeight={LUNA_SNOW_STATS.capsuleHeight}
        poseRef={poseRef}
        flip180={flip180}
        fallback={<StylizedLunaSnowMesh isSkating={isSkating} hitFlash={hitFlash} />}
      />

      {/* Vibranium Mark Floating Wakandan Glyph + Ground Ring */}
      <group ref={markGroupRef} visible={false}>
        {/* Floating diamond crest above head */}
        <mesh position={[0, 2.35, 0]} rotation={[0, 0, Math.PI / 4]}>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial
            color="#f3d9ff"
            emissive="#c77dff"
            emissiveIntensity={3.5}
          />
        </mesh>
        {/* Orbiting energy ring around torso */}
        <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.68, 0.03, 8, 32]} />
          <meshStandardMaterial
            color="#e0aaff"
            emissive="#9d4edd"
            emissiveIntensity={3.0}
          />
        </mesh>
      </group>

      {/* Hitbox Capsule Visualizer */}
      {showHitboxes && (
        <mesh position={[0, LUNA_SNOW_STATS.capsuleHeight * 0.5, 0]}>
          <capsuleGeometry
            args={[
              LUNA_SNOW_STATS.capsuleRadius,
              LUNA_SNOW_STATS.capsuleHeight - LUNA_SNOW_STATS.capsuleRadius * 2,
              6,
              12,
            ]}
          />
          <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.45} />
        </mesh>
      )}

      {/* Overhead HP & Mark Indicator */}
      {alive && (
        <Html position={[0, 2.1, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
          <div className="pointer-events-none flex flex-col items-center gap-0.5 w-24">
            <div
              ref={markBadgeRef}
              className="px-1.5 py-0.5 rounded bg-purple-600/90 text-[9px] font-bold tracking-wider text-purple-50 border border-purple-300/70 transition-opacity"
              style={{ opacity: 0 }}
            >
              VIBRANIUM MARK
            </div>
            <div className="w-full flex items-center justify-between text-[10px] font-bold text-sky-100 drop-shadow">
              <span>LUNA</span>
              <span ref={hpTextRef}>275</span>
            </div>
            <div className="w-full h-1.5 bg-slate-900/90 rounded-full overflow-hidden border border-white/20">
              <div
                ref={hpFillRef}
                className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-[width] duration-75"
                style={{ width: '100%' }}
              />
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
