import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SimulationState } from '../../engine/simulation';

export function VFXLayer({
  simRef,
}: {
  simRef: React.MutableRefObject<SimulationState>;
}) {
  const projGroupRef = useRef<THREE.Group>(null);
  const burstGroupRef = useRef<THREE.Group>(null);
  const trailGroupRef = useRef<THREE.Group>(null);

  const spearGeo = useMemo(() => new THREE.ConeGeometry(0.11, 1.35, 8), []);
  const spearMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f3d9ff',
        emissive: '#9d4edd',
        emissiveIntensity: 3.2,
      }),
    []
  );

  // Imperatively sync dynamic projectiles/bursts/trails to Three.js objects without React state churn
  const sphereGeo = useMemo(() => new THREE.SphereGeometry(1, 20, 16), []);
  const ringGeo = useMemo(() => new THREE.TorusGeometry(1, 0.06, 8, 32), []);
  const boxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const cylGeo = useMemo(() => new THREE.CylinderGeometry(0.14, 0.14, 1, 8), []);

  useFrame(() => {
    const sim = simRef.current;

    // 1. Projectiles
    if (projGroupRef.current) {
      const grp = projGroupRef.current;
      while (grp.children.length > sim.projectiles.length) {
        grp.remove(grp.children[grp.children.length - 1]);
      }
      while (grp.children.length < sim.projectiles.length) {
        const mesh = new THREE.Mesh(spearGeo, spearMat);
        grp.add(mesh);
      }
      sim.projectiles.forEach((p, idx) => {
        const mesh = grp.children[idx] as THREE.Mesh;
        mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
        const dir = new THREE.Vector3(p.vel.x, p.vel.y, p.vel.z).normalize();
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      });
    }

    // 2. Bursts
    if (burstGroupRef.current) {
      const grp = burstGroupRef.current;
      while (grp.children.length > sim.bursts.length) {
        const child = grp.children[grp.children.length - 1] as THREE.Mesh;
        (child.material as THREE.Material).dispose();
        grp.remove(child);
      }
      while (grp.children.length < sim.bursts.length) {
        const mat = new THREE.MeshBasicMaterial({
          color: '#c77dff',
          transparent: true,
          opacity: 0.4,
          wireframe: false,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(sphereGeo, mat);
        grp.add(mesh);
      }

      sim.bursts.forEach((b, idx) => {
        const mesh = grp.children[idx] as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const progress = Math.min(1, b.age / b.maxAge);
        const inv = 1 - progress;

        mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
        mesh.rotation.set(0, 0, 0);

        if (b.kind === 'spear_aoe') {
          if (mesh.geometry !== sphereGeo) mesh.geometry = sphereGeo;
          const s = b.radius * (0.4 + 0.6 * Math.sqrt(progress));
          mesh.scale.setScalar(s);
          mat.color.set('#9d4edd');
          mat.wireframe = true;
          mat.opacity = inv * 0.55;
        } else if (b.kind === 'dash_reset') {
          if (mesh.geometry !== ringGeo) mesh.geometry = ringGeo;
          mesh.rotation.x = Math.PI / 2;
          const s = 0.6 + progress * b.radius;
          mesh.scale.setScalar(s);
          mat.color.set('#e0aaff');
          mat.wireframe = false;
          mat.opacity = inv * 0.9;
        } else if (b.kind === 'ult_wave') {
          if (mesh.geometry !== boxGeo) mesh.geometry = boxGeo;
          mesh.rotation.y = b.yaw;
          const fx = -Math.sin(b.yaw);
          const fz = -Math.cos(b.yaw);
          mesh.position.set(
            b.pos.x + fx * (b.radius * 0.48),
            b.pos.y + 1.8,
            b.pos.z + fz * (b.radius * 0.48)
          );
          mesh.scale.set(20 * (0.5 + 0.5 * progress), 3.5 * inv + 0.3, b.radius);
          mat.color.set('#7b2cbf');
          mat.wireframe = true;
          mat.opacity = inv * 0.65;
        } else if (b.kind === 'claw_slash') {
          if (mesh.geometry !== ringGeo) mesh.geometry = ringGeo;
          const fx = -Math.sin(b.yaw);
          const fz = -Math.cos(b.yaw);
          mesh.position.set(b.pos.x + fx * 1.4, b.pos.y, b.pos.z + fz * 1.4);
          mesh.rotation.set(0.35, b.yaw, 0.45);
          mesh.scale.set(1.25, 1.25, 1.25);
          mat.color.set('#e0aaff');
          mat.wireframe = false;
          mat.opacity = inv * 0.85;
        } else {
          // dimensional_boom
          if (mesh.geometry !== sphereGeo) mesh.geometry = sphereGeo;
          mesh.scale.setScalar(b.radius * (0.3 + 0.7 * progress));
          mat.color.set('#f72585');
          mat.wireframe = true;
          mat.opacity = inv * 0.65;
        }
      });
    }

    // 3. Dash Trails
    if (trailGroupRef.current) {
      const grp = trailGroupRef.current;
      while (grp.children.length > sim.trails.length) {
        const child = grp.children[grp.children.length - 1] as THREE.Mesh;
        (child.material as THREE.Material).dispose();
        grp.remove(child);
      }
      while (grp.children.length < sim.trails.length) {
        const mat = new THREE.MeshBasicMaterial({
          color: '#c77dff',
          transparent: true,
          opacity: 0.7,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(cylGeo, mat);
        grp.add(mesh);
      }

      sim.trails.forEach((tr, idx) => {
        const mesh = grp.children[idx] as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const inv = 1 - Math.min(1, tr.age / tr.maxAge);
        const start = new THREE.Vector3(tr.start.x, tr.start.y, tr.start.z);
        const end = new THREE.Vector3(tr.end.x, tr.end.y, tr.end.z);
        const mid = start.clone().add(end).multiplyScalar(0.5);
        const delta = end.clone().sub(start);
        const len = Math.max(0.05, delta.length());

        mesh.position.copy(mid);
        mesh.scale.set(
          tr.kind === 'spirit_rend' ? 1.5 * inv : 2.1 * inv,
          len,
          tr.kind === 'spirit_rend' ? 1.5 * inv : 2.1 * inv
        );
        if (len > 0.001) {
          mesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            delta.normalize()
          );
        }
        mat.color.set(tr.kind === 'spirit_rend' ? '#c77dff' : '#9d4edd');
        mat.opacity = inv * 0.75;
      });
    }
  });

  return (
    <group>
      <group ref={projGroupRef} />
      <group ref={burstGroupRef} />
      <group ref={trailGroupRef} />
    </group>
  );
}
