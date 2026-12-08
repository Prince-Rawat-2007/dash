import { Grid, Text } from '@react-three/drei';
import { ARENA_BLOCKS, ARENA_HALF, ARENA_SIZE } from '../../engine/arenaGeometry';

export function Arena() {
  return (
    <group>
      {/* Main Wakanda Cyber-Training Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
        <planeGeometry args={[ARENA_SIZE, ARENA_SIZE]} />
        <meshStandardMaterial color="#0b0912" roughness={0.85} metalness={0.25} />
      </mesh>

      <Grid
        position={[0, 0.005, 0]}
        args={[ARENA_SIZE, ARENA_SIZE]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#211834"
        sectionSize={5}
        sectionThickness={1.2}
        sectionColor="#5a189a"
        fadeDistance={48}
        fadeStrength={1}
      />

      {/* Distance Rings around primary target zone (z = -2) to visualize 5m Spear & 15m Dash */}
      {[5, 10, 15, 20].map((r) => (
        <group key={r} position={[0, 0.015, -2]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[r - 0.04, r + 0.04, 64]} />
            <meshBasicMaterial
              color={r === 15 ? '#c77dff' : r === 5 ? '#7b2cbf' : '#3c1e63'}
              transparent
              opacity={r === 15 ? 0.65 : 0.45}
            />
          </mesh>
          <Text
            position={[0, 0.02, r - 0.45]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.45}
            color={r === 15 ? '#e0aaff' : '#9d7cc7'}
            anchorX="center"
            anchorY="middle"
          >
            {r === 15 ? '15m (MAX DASH)' : r === 5 ? '5m (SPEAR AOE)' : `${r}m`}
          </Text>
        </group>
      ))}

      {/* Arena Blocks (Monolith Pillars, High Ground, Wall-Run Walls) */}
      {ARENA_BLOCKS.map((box) => {
        const w = box.maxX - box.minX;
        const h = box.maxY - box.minY;
        const d = box.maxZ - box.minZ;
        const cx = (box.minX + box.maxX) * 0.5;
        const cy = (box.minY + box.maxY) * 0.5;
        const cz = (box.minZ + box.maxZ) * 0.5;

        return (
          <group key={box.id} position={[cx, cy, cz]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
              <meshStandardMaterial color={box.color} roughness={0.65} metalness={0.45} />
            </mesh>
            {/* Wakandan neon trim near top */}
            <mesh position={[0, h * 0.5 - 0.15, 0]}>
              <boxGeometry args={[w + 0.04, 0.12, d + 0.04]} />
              <meshStandardMaterial
                color={box.accent ?? '#9d4edd'}
                emissive={box.accent ?? '#9d4edd'}
                emissiveIntensity={1.6}
              />
            </mesh>
            {/* Wall-run indicator stripe */}
            {box.id.includes('wall-run') && (
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[w + 0.06, 0.08, d - 0.5]} />
                <meshStandardMaterial
                  color="#e0aaff"
                  emissive="#c77dff"
                  emissiveIntensity={2.2}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Outer Perimeter Walls (Wall-Crawlable) */}
      {[
        { pos: [0, 7, -ARENA_HALF] as [number, number, number], args: [ARENA_SIZE, 14, 0.5] as [number, number, number] },
        { pos: [0, 7, ARENA_HALF] as [number, number, number], args: [ARENA_SIZE, 14, 0.5] as [number, number, number] },
        { pos: [-ARENA_HALF, 7, 0] as [number, number, number], args: [0.5, 14, ARENA_SIZE] as [number, number, number] },
        { pos: [ARENA_HALF, 7, 0] as [number, number, number], args: [0.5, 14, ARENA_SIZE] as [number, number, number] },
      ].map((wall, i) => (
        <mesh key={i} position={wall.pos} receiveShadow>
          <boxGeometry args={wall.args} />
          <meshStandardMaterial color="#0e0b18" roughness={0.8} metalness={0.35} />
        </mesh>
      ))}
    </group>
  );
}
