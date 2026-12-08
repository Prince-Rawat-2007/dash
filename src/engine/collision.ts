export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  wallClimbable?: boolean;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function distSq(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

export function dist(a: Vec3, b: Vec3): number {
  return Math.sqrt(distSq(a, b));
}

export function normalize(v: Vec3): Vec3 {
  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  if (len < 1e-8) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Closest squared distance between segment P(s) = p0 + s*(p1-p0) and Q(t) = q0 + t*(q1-q0),
 * s, t in [0, 1]. Used for continuous swept-capsule collision (zero tunneling at 50 m/s).
 */
export function closestDistanceSqBetweenSegments(
  p0: Vec3,
  p1: Vec3,
  q0: Vec3,
  q1: Vec3
): { distSq: number; s: number; t: number } {
  const d1x = p1.x - p0.x;
  const d1y = p1.y - p0.y;
  const d1z = p1.z - p0.z;
  const d2x = q1.x - q0.x;
  const d2y = q1.y - q0.y;
  const d2z = q1.z - q0.z;
  const rx = p0.x - q0.x;
  const ry = p0.y - q0.y;
  const rz = p0.z - q0.z;

  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;

  let s = 0;
  let t = 0;
  const EPS = 1e-8;

  if (a <= EPS && e <= EPS) {
    return { distSq: rx * rx + ry * ry + rz * rz, s: 0, t: 0 };
  }
  if (a <= EPS) {
    s = 0;
    t = clamp(f / e, 0, 1);
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) {
      t = 0;
      s = clamp(-c / a, 0, 1);
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      s = denom !== 0 ? clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clamp((b - c) / a, 0, 1);
      }
    }
  }

  const cx = rx + d1x * s - d2x * t;
  const cy = ry + d1y * s - d2y * t;
  const cz = rz + d1z * s - d2z * t;
  return { distSq: cx * cx + cy * cy + cz * cz, s, t };
}

/**
 * Continuous swept sphere (center of dasher) against vertical character capsule.
 * Bot position is at feet (y = ground/platform level).
 */
export function sweptSphereVsCapsule(
  dashPrevCenter: Vec3,
  dashNextCenter: Vec3,
  dashRadius: number,
  botFeetPos: Vec3,
  botRadius: number,
  botHeight: number
): { hit: boolean; s: number; distanceSq: number } {
  const capBottom: Vec3 = {
    x: botFeetPos.x,
    y: botFeetPos.y + botRadius,
    z: botFeetPos.z,
  };
  const capTop: Vec3 = {
    x: botFeetPos.x,
    y: botFeetPos.y + Math.max(botRadius, botHeight - botRadius),
    z: botFeetPos.z,
  };

  const res = closestDistanceSqBetweenSegments(
    dashPrevCenter,
    dashNextCenter,
    capBottom,
    capTop
  );
  const combinedRadius = dashRadius + botRadius;
  return {
    hit: res.distSq <= combinedRadius * combinedRadius,
    s: res.s,
    distanceSq: res.distSq,
  };
}

/**
 * Point-to-segment distance squared for spherical AoE checks (Spear Toss 5m field, Melee).
 */
export function sphereVsCapsule(
  center: Vec3,
  sphereRadius: number,
  botFeetPos: Vec3,
  botRadius: number,
  botHeight: number
): boolean {
  const hit = sweptSphereVsCapsule(
    center,
    center,
    sphereRadius,
    botFeetPos,
    botRadius,
    botHeight
  );
  return hit.hit;
}

/**
 * Bast's Descent (Ultimate) cuboid + 150 deg forward arc check.
 * Cuboid dimensions: 22m length, 20m width, 7m height.
 */
export function bastDescentHitCheck(
  origin: Vec3,
  yawRad: number,
  length: number,
  width: number,
  height: number,
  angleDeg: number,
  botFeetPos: Vec3,
  botRadius: number,
  botHeight: number
): boolean {
  const botCenterY = botFeetPos.y + botHeight * 0.5;
  if (
    botCenterY + botHeight * 0.5 < origin.y - 1.5 ||
    botCenterY - botHeight * 0.5 > origin.y + height
  ) {
    return false;
  }

  // Forward direction in XZ from yaw (yaw=0 looks toward -Z in Three.js)
  const fx = -Math.sin(yawRad);
  const fz = -Math.cos(yawRad);
  // Right vector in XZ
  const rx = Math.cos(yawRad);
  const rz = -Math.sin(yawRad);

  const dx = botFeetPos.x - origin.x;
  const dz = botFeetPos.z - origin.z;

  const forwardProj = dx * fx + dz * fz;
  const rightProj = dx * rx + dz * rz;

  if (forwardProj < -botRadius || forwardProj > length + botRadius) {
    return false;
  }
  if (Math.abs(rightProj) > width * 0.5 + botRadius) {
    return false;
  }

  // Angle check (150 deg cone) for targets beyond point-blank
  const planarDist = Math.sqrt(dx * dx + dz * dz);
  if (planarDist > 1.5) {
    const cosHalf = Math.cos(((angleDeg * 0.5) * Math.PI) / 180);
    const dot = forwardProj / planarDist;
    if (dot < cosHalf) return false;
  }

  return true;
}

/**
 * Resolves player/bot capsule against static AABB arena blocks + floor/boundaries.
 * Returns updated position, velocity, grounded state, and touching wall normal (for wall-run).
 */
export function resolveArenaCollision(
  pos: Vec3,
  vel: Vec3,
  radius: number,
  height: number,
  blocks: AABB[],
  arenaHalfExtent = 29.7
): {
  pos: Vec3;
  vel: Vec3;
  grounded: boolean;
  wallNormal: Vec3 | null;
  wallTopY: number | null;
} {
  const nextPos = { ...pos };
  const nextVel = { ...vel };
  let grounded = false;
  let wallNormal: Vec3 | null = null;
  let wallTopY: number | null = null;
  const wallSenseRadius = radius + 0.24;

  // Floor
  if (nextPos.y <= 0) {
    nextPos.y = 0;
    if (nextVel.y < 0) nextVel.y = 0;
    grounded = true;
  }

  // Arena outer walls (climbable!)
  if (nextPos.x <= -arenaHalfExtent + wallSenseRadius) {
    wallNormal = { x: 1, y: 0, z: 0 };
    wallTopY = 14;
  }
  if (nextPos.x < -arenaHalfExtent + radius) {
    nextPos.x = -arenaHalfExtent + radius;
    if (nextVel.x < 0) nextVel.x = 0;
  }
  if (nextPos.x >= arenaHalfExtent - wallSenseRadius) {
    wallNormal = { x: -1, y: 0, z: 0 };
    wallTopY = 14;
  }
  if (nextPos.x > arenaHalfExtent - radius) {
    nextPos.x = arenaHalfExtent - radius;
    if (nextVel.x > 0) nextVel.x = 0;
  }

  if (nextPos.z <= -arenaHalfExtent + wallSenseRadius) {
    wallNormal = { x: 0, y: 0, z: 1 };
    wallTopY = 14;
  }
  if (nextPos.z < -arenaHalfExtent + radius) {
    nextPos.z = -arenaHalfExtent + radius;
    if (nextVel.z < 0) nextVel.z = 0;
  }
  if (nextPos.z >= arenaHalfExtent - wallSenseRadius) {
    wallNormal = { x: 0, y: 0, z: -1 };
    wallTopY = 14;
  }
  if (nextPos.z > arenaHalfExtent - radius) {
    nextPos.z = arenaHalfExtent - radius;
    if (nextVel.z > 0) nextVel.z = 0;
  }

  // Static AABB blocks
  for (const box of blocks) {
    const feetY = nextPos.y;
    const headY = nextPos.y + height;
    if (headY <= box.minY || feetY >= box.maxY) continue;

    // Closest point on AABB XZ to circle center
    const closestX = clamp(nextPos.x, box.minX, box.maxX);
    const closestZ = clamp(nextPos.z, box.minZ, box.maxZ);
    const dx = nextPos.x - closestX;
    const dz = nextPos.z - closestZ;
    const d2 = dx * dx + dz * dz;

    if (d2 >= wallSenseRadius * wallSenseRadius) continue;

    // Check if landing on top of the box
    const penTop = box.maxY - feetY;
    if (d2 < radius * radius && penTop > 0 && penTop <= 0.55 && nextVel.y <= 0.5) {
      nextPos.y = box.maxY;
      if (nextVel.y < 0) nextVel.y = 0;
      grounded = true;
      continue;
    }

    // Wall proximity detection (even within 0.24m sensor band so Subtle Step never flickers)
    if (box.wallClimbable !== false && penTop > 0.25) {
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        wallNormal = { x: dx / d, y: 0, z: dz / d };
      } else {
        const dLeft = Math.abs(nextPos.x - box.minX);
        const dRight = Math.abs(box.maxX - nextPos.x);
        const dFront = Math.abs(nextPos.z - box.minZ);
        const dBack = Math.abs(box.maxZ - nextPos.z);
        const minD = Math.min(dLeft, dRight, dFront, dBack);
        if (minD === dLeft) wallNormal = { x: -1, y: 0, z: 0 };
        else if (minD === dRight) wallNormal = { x: 1, y: 0, z: 0 };
        else if (minD === dFront) wallNormal = { x: 0, y: 0, z: -1 };
        else wallNormal = { x: 0, y: 0, z: 1 };
      }
      wallTopY = box.maxY;
    }

    if (d2 >= radius * radius) continue;

    // Hard collision pushout
    const penBottom = headY - box.minY;
    if (penBottom > 0 && penBottom <= 0.45 && nextVel.y > 0) {
      nextPos.y = box.minY - height;
      nextVel.y = 0;
      continue;
    }

    const penLeft = Math.abs(nextPos.x - box.minX) + radius;
    const penRight = Math.abs(box.maxX - nextPos.x) + radius;
    const penFront = Math.abs(nextPos.z - box.minZ) + radius;
    const penBack = Math.abs(box.maxZ - nextPos.z) + radius;

    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const nz = dz / d;
      const push = radius - d;
      nextPos.x += nx * push;
      nextPos.z += nz * push;
      const vn = nextVel.x * nx + nextVel.z * nz;
      if (vn < 0) {
        nextVel.x -= vn * nx;
        nextVel.z -= vn * nz;
      }
    } else {
      const minPen = Math.min(penLeft, penRight, penFront, penBack);
      if (minPen === penLeft) {
        nextPos.x = box.minX - radius;
        if (nextVel.x > 0) nextVel.x = 0;
      } else if (minPen === penRight) {
        nextPos.x = box.maxX + radius;
        if (nextVel.x < 0) nextVel.x = 0;
      } else if (minPen === penFront) {
        nextPos.z = box.minZ - radius;
        if (nextVel.z > 0) nextVel.z = 0;
      } else {
        nextPos.z = box.maxZ + radius;
        if (nextVel.z < 0) nextVel.z = 0;
      }
    }
  }

  return { pos: nextPos, vel: nextVel, grounded, wallNormal, wallTopY };
}
