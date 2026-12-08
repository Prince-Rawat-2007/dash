import React, { Suspense, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';

export type HeroPoseState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'double_jump'
  | 'dash'
  | 'kick'
  | 'wallrun'
  | 'ult'
  | 'skate';

interface CustomGlbProps {
  url: string;
  targetHeight: number;
  poseRef: React.MutableRefObject<HeroPoseState>;
  flip180: boolean;
}

function CustomGlbInner({ url, targetHeight, poseRef, flip180 }: CustomGlbProps) {
  const gltf = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const activeClipRef = useRef<string | null>(null);
  const doubleJumpElapsedRef = useRef<number>(0);
  const wasDoubleJumpRef = useRef<boolean>(false);

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.05 ? targetHeight / size.y : 1;
    clone.scale.setScalar(scale);
    const scaledBox = new THREE.Box3().setFromObject(clone);
    clone.position.y -= scaledBox.min.y;
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return clone;
  }, [gltf.scene, targetHeight]);

  const { actions, names } = useAnimations(gltf.animations, groupRef);

  useFrame((state, delta) => {
    const pose = poseRef.current;
    const t = state.clock.elapsedTime;

    if (pose === 'double_jump') {
      if (!wasDoubleJumpRef.current) {
        doubleJumpElapsedRef.current = 0;
        wasDoubleJumpRef.current = true;
      } else {
        doubleJumpElapsedRef.current += delta;
      }
    } else {
      wasDoubleJumpRef.current = false;
    }

    // 1. Select & crossfade GLB animation clip imperatively when pose changes
    if (names.length > 0) {
      const findClip = (keywords: string[]) =>
        names.find((n) => keywords.some((k) => n.toLowerCase() === k)) ??
        names.find((n) => keywords.some((k) => n.toLowerCase().includes(k)));

      let targetName: string | undefined;
      let clipSpeed = 1.0;

      if (pose === 'dash' || pose === 'ult') {
        targetName = findClip(['102671_leopard', 'leopard', 'dash', 'pounce', 'run_fwd_n', 'run']);
        clipSpeed = pose === 'dash' ? 1.9 : 1.25;
      } else if (pose === 'double_jump') {
        targetName = findClip(['102671_leopard', 'leopard', 'jump', 'run_fwd_n', 'run']);
        clipSpeed = 1.5;
      } else if (pose === 'jump') {
        targetName = findClip(['102671_leopard', 'jump', 'run_fwd_n', 'run']);
        clipSpeed = 0.65;
      } else if (pose === 'kick') {
        targetName = findClip(['kick', 'spin', '102671_leopard', 'run_fwd_n', 'run']);
        clipSpeed = 1.4;
      } else if (pose === 'skate') {
        targetName = findClip(['skate', 'glide', 'run_fwd_n', 'run']);
        clipSpeed = 1.1;
      } else if (pose === 'wallrun') {
        // Use Run_Fwd_N (698 full-body channels), avoiding partial Run_Fwd_C (199 channels)
        targetName = findClip(['run_fwd_n', 'walk_fwd_c', 'run', 'walk']);
        clipSpeed = 1.75;
      } else if (pose === 'run') {
        targetName = findClip(['run_fwd_n', 'walk_fwd_c', 'run', 'walk']);
        clipSpeed = 1.15;
      } else {
        targetName = findClip(['idle_c', 'idle_n', 'idle', 'stand']) ?? names[0];
        clipSpeed = 1.0;
      }

      const activeAction = targetName ? actions[targetName] : null;
      if (targetName && activeAction) {
        if (targetName !== activeClipRef.current) {
          if (activeClipRef.current && actions[activeClipRef.current]) {
            actions[activeClipRef.current]?.fadeOut(0.08);
          }
          activeAction.reset().fadeIn(0.08).play();
          activeClipRef.current = targetName;
        }
        activeAction.timeScale = clipSpeed;
      }
    }

    // 2. Procedural dynamic pose offsets (wall climb pitch, double-jump somersault, dash lunge, kick spin)
    if (groupRef.current) {
      const baseYaw = flip180 ? Math.PI : 0;
      const forwardPitchSign = flip180 ? 1 : -1;

      if (pose === 'dash') {
        groupRef.current.rotation.set(forwardPitchSign * 0.42, baseYaw, 0);
        groupRef.current.position.set(0, 0.08, 0);
      } else if (pose === 'wallrun') {
        // Tilt torso up against the wall while climbing
        groupRef.current.rotation.set(forwardPitchSign * 0.55, baseYaw, 0);
        groupRef.current.position.set(0, 0.12, 0);
      } else if (pose === 'double_jump') {
        const flipProgress = Math.min(1, doubleJumpElapsedRef.current / 0.4);
        groupRef.current.rotation.set(
          forwardPitchSign * flipProgress * Math.PI * 2,
          baseYaw,
          0
        );
        groupRef.current.position.set(0, 0.2, 0);
      } else if (pose === 'jump') {
        groupRef.current.rotation.set(forwardPitchSign * 0.14, baseYaw, 0);
        groupRef.current.position.set(0, 0.05, 0);
      } else if (pose === 'kick') {
        groupRef.current.rotation.set(forwardPitchSign * 0.25, baseYaw + t * 18, 0);
        groupRef.current.position.set(0, 0.18, 0);
      } else if (pose === 'skate') {
        groupRef.current.rotation.set(forwardPitchSign * 0.12, baseYaw, 0);
        groupRef.current.position.set(0, 0.04 + Math.sin(t * 7) * 0.04, 0);
      } else {
        groupRef.current.rotation.set(0, baseYaw, 0);
        groupRef.current.position.set(0, 0, 0);
      }
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={clonedScene} />
    </group>
  );
}

class ModelErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function StylizedBlackPantherMesh({
  poseRef,
  cunningRef,
}: {
  poseRef: React.MutableRefObject<HeroPoseState>;
  cunningRef: React.MutableRefObject<boolean>;
}) {
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const vibraniumMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const pose = poseRef.current;
    const body = bodyRef.current;
    if (!body) return;

    if (vibraniumMatRef.current) {
      const pulse = 1.6 + Math.sin(t * 6) * 0.4;
      vibraniumMatRef.current.emissiveIntensity = cunningRef.current
        ? pulse * 1.8
        : pose === 'dash'
          ? 3.4
          : pulse;
    }

    // Reset rotations smoothly
    if (pose === 'dash') {
      // Forward predator lunge
      body.rotation.x = -0.65;
      body.rotation.y = 0;
      body.position.y = 0.85;
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = 0.9;
        rightArmRef.current.rotation.x = -1.2;
      }
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = 0.85;
        rightLegRef.current.rotation.x = -0.5;
      }
    } else if (pose === 'kick') {
      // 360 Spinning Kick spiral
      body.rotation.x = -0.35;
      body.rotation.y = t * 18;
      body.position.y = 1.05;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -1.25;
      if (leftLegRef.current) leftLegRef.current.rotation.x = 0.4;
    } else if (pose === 'ult') {
      body.rotation.x = -0.45;
      body.rotation.y = 0;
      body.position.y = 1.2;
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -2.2;
        rightArmRef.current.rotation.x = -2.2;
      }
    } else if (pose === 'double_jump') {
      body.rotation.x = -(t * 15);
      body.rotation.y = 0;
      body.position.y = 1.05;
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = -0.8;
        rightLegRef.current.rotation.x = -0.8;
      }
    } else if (pose === 'jump') {
      body.rotation.x = -0.18;
      body.rotation.y = 0;
      body.position.y = 1.0;
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = -0.45;
        rightLegRef.current.rotation.x = 0.35;
      }
    } else if (pose === 'run' || pose === 'wallrun') {
      const freq = pose === 'wallrun' ? 18 : 12;
      body.rotation.x = pose === 'wallrun' ? -0.52 : -0.14;
      body.rotation.y = 0;
      body.position.y = 0.96 + Math.abs(Math.sin(t * freq)) * 0.06;
      const swing = Math.sin(t * freq) * 0.65;
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = swing;
        rightArmRef.current.rotation.x = -swing;
      }
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = -swing * 0.85;
        rightLegRef.current.rotation.x = swing * 0.85;
      }
    } else {
      // Idle combat stance
      body.rotation.x = -0.05;
      body.rotation.y = 0;
      body.position.y = 0.95 + Math.sin(t * 2.8) * 0.02;
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -0.35 + Math.sin(t * 2.8) * 0.05;
        rightArmRef.current.rotation.x = -0.35 - Math.sin(t * 2.8) * 0.05;
      }
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = 0.1;
        rightLegRef.current.rotation.x = -0.1;
      }
    }
  });

  return (
    <group ref={bodyRef} position={[0, 0.95, 0]}>
      {/* Torso */}
      <mesh castShadow position={[0, 0.25, 0]}>
        <capsuleGeometry args={[0.21, 0.36, 6, 12]} />
        <meshStandardMaterial color="#14131c" roughness={0.35} metalness={0.65} />
      </mesh>
      {/* Vibranium Necklace & Chest Trim */}
      <mesh position={[0, 0.45, -0.02]}>
        <torusGeometry args={[0.17, 0.028, 8, 20]} />
        <meshStandardMaterial
          ref={vibraniumMatRef}
          color="#c77dff"
          emissive="#9d4edd"
          emissiveIntensity={1.8}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
      {/* Chest Kinetic V-stripes */}
      <mesh position={[0, 0.32, -0.19]}>
        <boxGeometry args={[0.24, 0.08, 0.03]} />
        <meshStandardMaterial
          color="#e0aaff"
          emissive="#9d4edd"
          emissiveIntensity={2.0}
        />
      </mesh>

      {/* Head / Panther Cowl */}
      <group position={[0, 0.72, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.16, 14, 14]} />
          <meshStandardMaterial color="#100f16" roughness={0.3} metalness={0.75} />
        </mesh>
        {/* Panther Ears */}
        <mesh position={[-0.1, 0.14, 0.02]} rotation={[0.15, 0, 0.28]}>
          <coneGeometry args={[0.045, 0.12, 4]} />
          <meshStandardMaterial color="#1a1726" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0.1, 0.14, 0.02]} rotation={[0.15, 0, -0.28]}>
          <coneGeometry args={[0.045, 0.12, 4]} />
          <meshStandardMaterial color="#1a1726" metalness={0.8} roughness={0.25} />
        </mesh>
        {/* Glowing Eyes (facing -Z forward) */}
        <mesh position={[-0.055, 0.02, -0.145]}>
          <boxGeometry args={[0.045, 0.018, 0.02]} />
          <meshStandardMaterial color="#f3d9ff" emissive="#c77dff" emissiveIntensity={3} />
        </mesh>
        <mesh position={[0.055, 0.02, -0.145]}>
          <boxGeometry args={[0.045, 0.018, 0.02]} />
          <meshStandardMaterial color="#f3d9ff" emissive="#c77dff" emissiveIntensity={3} />
        </mesh>
      </group>

      {/* Arms + Vibranium Claws */}
      <group ref={leftArmRef} position={[-0.28, 0.42, 0]}>
        <mesh castShadow position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.065, 0.36, 4, 8]} />
          <meshStandardMaterial color="#161520" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.45, -0.05]}>
          <boxGeometry args={[0.09, 0.1, 0.14]} />
          <meshStandardMaterial color="#e0aaff" emissive="#9d4edd" emissiveIntensity={2.2} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.28, 0.42, 0]}>
        <mesh castShadow position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.065, 0.36, 4, 8]} />
          <meshStandardMaterial color="#161520" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.45, -0.05]}>
          <boxGeometry args={[0.09, 0.1, 0.14]} />
          <meshStandardMaterial color="#e0aaff" emissive="#9d4edd" emissiveIntensity={2.2} />
        </mesh>
      </group>

      {/* Legs */}
      <group ref={leftLegRef} position={[-0.12, -0.1, 0]}>
        <mesh castShadow position={[0, -0.38, 0]}>
          <capsuleGeometry args={[0.08, 0.52, 4, 8]} />
          <meshStandardMaterial color="#121119" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.72, -0.04]}>
          <boxGeometry args={[0.11, 0.12, 0.22]} />
          <meshStandardMaterial color="#9d4edd" emissive="#7b2cbf" emissiveIntensity={1.2} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.12, -0.1, 0]}>
        <mesh castShadow position={[0, -0.38, 0]}>
          <capsuleGeometry args={[0.08, 0.52, 4, 8]} />
          <meshStandardMaterial color="#121119" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.72, -0.04]}>
          <boxGeometry args={[0.11, 0.12, 0.22]} />
          <meshStandardMaterial color="#9d4edd" emissive="#7b2cbf" emissiveIntensity={1.2} />
        </mesh>
      </group>
    </group>
  );
}

export function StylizedLunaSnowMesh({
  isSkating,
  hitFlash,
}: {
  isSkating: boolean;
  hitFlash: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.position.y = isSkating
        ? 0.94 + Math.sin(t * 8) * 0.05
        : 0.92 + Math.sin(t * 3.2) * 0.025;
      groupRef.current.rotation.x = isSkating ? -0.18 : 0;
    }
    if (leftLegRef.current && rightLegRef.current) {
      const swing = isSkating ? Math.sin(t * 7) * 0.45 : Math.sin(t * 4) * 0.15;
      leftLegRef.current.rotation.x = swing;
      rightLegRef.current.rotation.x = -swing;
    }
  });

  const armorEmissive = hitFlash ? '#ff4d6d' : '#00b4d8';
  const jacketColor = hitFlash ? '#ffd6e0' : '#eaf6ff';

  return (
    <group ref={groupRef} position={[0, 0.92, 0]}>
      {/* Torso / Asymmetric K-Pop Frost Jacket */}
      <mesh castShadow position={[0, 0.22, 0]}>
        <capsuleGeometry args={[0.18, 0.34, 6, 12]} />
        <meshStandardMaterial color={jacketColor} roughness={0.4} metalness={0.2} />
      </mesh>
      {/* Left Frost Sleeve Accent */}
      <mesh position={[-0.22, 0.28, 0]} rotation={[0, 0, 0.15]}>
        <capsuleGeometry args={[0.06, 0.32, 4, 8]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive={armorEmissive}
          emissiveIntensity={0.8}
        />
      </mesh>
      {/* Right Dark Glove Sleeve */}
      <mesh position={[0.22, 0.28, 0]} rotation={[0, 0, -0.15]}>
        <capsuleGeometry args={[0.06, 0.32, 4, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.35} />
      </mesh>

      {/* Head & Dual-Tone Hair */}
      <group position={[0, 0.68, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.145, 14, 14]} />
          <meshStandardMaterial color="#f8e3d9" roughness={0.5} />
        </mesh>
        {/* Ice-white & dark-blue hair cap */}
        <mesh position={[-0.04, 0.04, 0.02]}>
          <sphereGeometry args={[0.155, 12, 12, 0, Math.PI]} />
          <meshStandardMaterial color="#e0f2fe" roughness={0.45} />
        </mesh>
        <mesh position={[0.04, 0.04, 0.03]}>
          <sphereGeometry args={[0.152, 12, 12, Math.PI, Math.PI]} />
          <meshStandardMaterial color="#0f172a" roughness={0.45} />
        </mesh>
      </group>

      {/* Legs & Glowing Ice Skates */}
      <group ref={leftLegRef} position={[-0.1, -0.12, 0]}>
        <mesh castShadow position={[0, -0.36, 0]}>
          <capsuleGeometry args={[0.07, 0.5, 4, 8]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.7, -0.04]}>
          <boxGeometry args={[0.09, 0.12, 0.24]} />
          <meshStandardMaterial
            color="#7dd3fc"
            emissive="#0ea5e9"
            emissiveIntensity={isSkating ? 2.6 : 1.1}
          />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.1, -0.12, 0]}>
        <mesh castShadow position={[0, -0.36, 0]}>
          <capsuleGeometry args={[0.07, 0.5, 4, 8]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.7, -0.04]}>
          <boxGeometry args={[0.09, 0.12, 0.24]} />
          <meshStandardMaterial
            color="#7dd3fc"
            emissive="#0ea5e9"
            emissiveIntensity={isSkating ? 2.6 : 1.1}
          />
        </mesh>
      </group>
    </group>
  );
}

export function HeroModelWrapper({
  customUrl,
  targetHeight,
  poseRef,
  flip180 = true,
  fallback,
}: {
  customUrl: string | null;
  targetHeight: number;
  poseRef: React.MutableRefObject<HeroPoseState>;
  flip180?: boolean;
  fallback: React.ReactNode;
}) {
  if (!customUrl) return <>{fallback}</>;
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <CustomGlbInner
          url={customUrl}
          targetHeight={targetHeight}
          poseRef={poseRef}
          flip180={flip180}
        />
      </Suspense>
    </ModelErrorBoundary>
  );
}
