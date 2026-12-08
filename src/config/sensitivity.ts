// Marvel Rivals camera & sensitivity constants
// Yaw constant verified from community sensitivity measurements:
// Marvel Rivals = 0.0175 degrees per mouse count at sensitivity 1.0
// Overwatch 2  = 0.0066 degrees per mouse count at sensitivity 1.0
// Valorant     = 0.0700 degrees per mouse count at sensitivity 1.0

export const MR_YAW_DEG_PER_COUNT = 0.0175;
export const OW2_YAW_DEG_PER_COUNT = 0.0066;
export const VALORANT_YAW_DEG_PER_COUNT = 0.07;

export const DEFAULT_MR_HFOV_DEG = 90;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function computeCmPer360(dpi: number, mrSens: number): number {
  if (dpi <= 0 || mrSens <= 0) return Infinity;
  const countsPer360 = 360 / (MR_YAW_DEG_PER_COUNT * mrSens);
  const inchesPer360 = countsPer360 / dpi;
  return inchesPer360 * 2.54;
}

export function sensFromCmPer360(dpi: number, cmPer360: number): number {
  if (dpi <= 0 || cmPer360 <= 0) return 1;
  const inchesPer360 = cmPer360 / 2.54;
  const countsPer360 = inchesPer360 * dpi;
  return 360 / (countsPer360 * MR_YAW_DEG_PER_COUNT);
}

export function ow2ToMarvelRivals(ow2Sens: number): number {
  return ow2Sens * (OW2_YAW_DEG_PER_COUNT / MR_YAW_DEG_PER_COUNT);
}

export function marvelRivalsToOw2(mrSens: number): number {
  return mrSens * (MR_YAW_DEG_PER_COUNT / OW2_YAW_DEG_PER_COUNT);
}

export function valorantToMarvelRivals(valSens: number): number {
  return valSens * (VALORANT_YAW_DEG_PER_COUNT / MR_YAW_DEG_PER_COUNT);
}

/**
 * Converts a 16:9 horizontal FOV (Marvel Rivals uses 90 deg hFOV on Unreal Engine 5)
 * to vertical FOV required by Three.js PerspectiveCamera.
 */
export function horizontalFovToVerticalFov(hFovDeg: number, aspect: number): number {
  const safeAspect = Math.max(0.25, aspect);
  const hRad = hFovDeg * DEG_TO_RAD;
  const vRad = 2 * Math.atan(Math.tan(hRad / 2) / safeAspect);
  return vRad * RAD_TO_DEG;
}

/**
 * Converts raw mouse pixel/count deltas into yaw and pitch radian deltas.
 */
export function mouseDeltaToRadians(
  dx: number,
  dy: number,
  sensX: number,
  sensY: number
): { dYaw: number; dPitch: number } {
  return {
    dYaw: -dx * MR_YAW_DEG_PER_COUNT * sensX * DEG_TO_RAD,
    dPitch: -dy * MR_YAW_DEG_PER_COUNT * sensY * DEG_TO_RAD,
  };
}

/**
 * Computes signed shortest angular difference in degrees between two yaw angles (radians).
 */
export function shortestAngleDiffDeg(fromYawRad: number, toYawRad: number): number {
  let diff = (toYawRad - fromYawRad) * RAD_TO_DEG;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
}
