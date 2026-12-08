import { describe, expect, it } from 'vitest';
import { BLACK_PANTHER_PRESETS } from '../config/heroStats';
import {
  computeCmPer360,
  horizontalFovToVerticalFov,
  ow2ToMarvelRivals,
  sensFromCmPer360,
} from '../config/sensitivity';
import {
  bastDescentHitCheck,
  sphereVsCapsule,
  sweptSphereVsCapsule,
} from '../engine/collision';
import {
  SimEvents,
  SimInputState,
  createSimulation,
  stepSimulation,
} from '../engine/simulation';

function emptyInput(overrides: Partial<SimInputState> = {}): SimInputState {
  return {
    moveForward: 0,
    moveRight: 0,
    jumpHeld: false,
    jumpPressed: false,
    lmbPressed: false,
    rmbPressed: false,
    shiftPressed: false,
    kickPressed: false,
    ultPressed: false,
    teamUpPressed: false,
    aimTargetWorld: null,
    ...overrides,
  };
}

describe('Sensitivity & FOV Math', () => {
  it('computes Marvel Rivals cm/360 using 0.0175 deg/count yaw', () => {
    const cm = computeCmPer360(800, 1.5);
    // 360 / (800 * 0.0175 * 1.5) * 2.54 = 360 / 21 * 2.54 = 43.5428 cm
    expect(cm).toBeCloseTo(43.54, 1);
    expect(sensFromCmPer360(800, cm)).toBeCloseTo(1.5, 4);
  });

  it('converts Overwatch 2 sensitivity to Marvel Rivals accurately', () => {
    const mr = ow2ToMarvelRivals(4.0);
    // 4.0 * (0.0066 / 0.0175) = 1.50857
    expect(mr).toBeCloseTo(1.5086, 3);
  });

  it('converts 90 deg 16:9 horizontal FOV to ~58.72 deg vertical FOV', () => {
    const vFov = horizontalFovToVerticalFov(90, 16 / 9);
    expect(vFov).toBeCloseTo(58.72, 1);
  });
});

describe('Swept Collision & AoE Geometry', () => {
  it('detects 50 m/s Spirit Rend hit without tunneling across fast step', () => {
    const botPos = { x: 0, y: 0, z: 0 };
    // Dash goes from z = +8 to z = -8 in one huge sweep
    const res = sweptSphereVsCapsule(
      { x: 0, y: 1, z: 8 },
      { x: 0, y: 1, z: -8 },
      1.35,
      botPos,
      0.45,
      1.78
    );
    expect(res.hit).toBe(true);
    expect(res.s).toBeCloseTo(0.5, 2);
  });

  it('checks 5m Spear Toss spherical AoE against bot capsule', () => {
    expect(
      sphereVsCapsule({ x: 4.9, y: 0.2, z: 0 }, 5.0, { x: 0, y: 0, z: 0 }, 0.45, 1.78)
    ).toBe(true);
    expect(
      sphereVsCapsule({ x: 6.0, y: 0.2, z: 0 }, 5.0, { x: 0, y: 0, z: 0 }, 0.45, 1.78)
    ).toBe(false);
  });

  it('validates Bast Descent cuboid + 150 deg cone', () => {
    const origin = { x: 0, y: 0, z: 10 };
    expect(
      bastDescentHitCheck(origin, 0, 22, 20, 7, 150, { x: 0, y: 0, z: -8 }, 0.45, 1.78)
    ).toBe(true);
    // Behind Black Panther should miss
    expect(
      bastDescentHitCheck(origin, 0, 22, 20, 7, 150, { x: 0, y: 0, z: 14 }, 0.45, 1.78)
    ).toBe(false);
  });
});

describe('Black Panther Simulation & 275 HP Combo Mechanics', () => {
  const stats = BLACK_PANTHER_PRESETS.current_2026;
  const simSettings = {
    instantCooldowns: false,
    infiniteUltimate: false,
    botHpOverride: 275,
    botSpeedMultiplier: 1.0,
  };

  it('applies Vibranium Mark on Spear Toss, resets Spirit Rend, and grants +25 Bonus HP', () => {
    const sim = createSimulation('ghost_dash_180', stats, 275);
    // Player spawns at z=6, Luna at z=-2 (8m away), yaw=0 faces -Z
    let dashReset: boolean | null = null;
    const events: SimEvents = {
      onDashEnd: (r) => {
        dashReset = r;
      },
    };

    // Throw Spear (RMB) aimed straight at Luna
    stepSimulation(
      sim,
      emptyInput({ rmbPressed: true, aimTargetWorld: { x: 0, y: 1.0, z: -2 } }),
      stats,
      simSettings,
      events,
      1 / 120
    );

    // Advance 0.3s so 60 m/s spear crosses 8m and impacts
    for (let i = 0; i < 36; i++) {
      stepSimulation(sim, emptyInput(), stats, simSettings, events, 1 / 120);
    }

    expect(sim.bots[0].hp).toBe(275 - stats.spearDamage); // 230 HP
    expect(sim.bots[0].vibraniumMarkRemaining).toBeGreaterThan(0);

    // Trigger Spirit Rend (Shift)
    stepSimulation(
      sim,
      emptyInput({ shiftPressed: true }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    // Advance full 0.3s dash
    for (let i = 0; i < 40; i++) {
      stepSimulation(sim, emptyInput(), stats, simSettings, events, 1 / 120);
    }

    expect(dashReset).toBe(true);
    expect(sim.player.spiritRendCooldown).toBe(0);
    expect(sim.player.bonusHp).toBeCloseTo(stats.spiritRendBonusHp, 0);
    expect(sim.bots[0].vibraniumMarkRemaining).toBe(0);
    expect(sim.bots[0].hp).toBe(275 - stats.spearDamage - stats.spiritRendDamage); // 150 HP
  });

  it('puts Spirit Rend on 10s cooldown when dashing unmarked target', () => {
    const sim = createSimulation('ghost_dash_180', stats, 275);
    let dashReset: boolean | null = null;
    const events: SimEvents = {
      onDashEnd: (r) => {
        dashReset = r;
      },
    };

    stepSimulation(
      sim,
      emptyInput({ shiftPressed: true }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    for (let i = 0; i < 40; i++) {
      stepSimulation(sim, emptyInput(), stats, simSettings, events, 1 / 120);
    }

    expect(dashReset).toBe(false);
    expect(sim.player.spiritRendCooldown).toBeGreaterThan(9.0);
  });

  it('executes full 275 HP kill combo (Spear + Dash + Kick + Dash = 280 dmg)', () => {
    const sim = createSimulation('ghost_dash_180', stats, 275);
    let killedTtk: number | null = null;
    const events: SimEvents = {
      onBotKilled: (ttk) => {
        killedTtk = ttk;
      },
    };

    // 1. Spear (45 dmg)
    stepSimulation(
      sim,
      emptyInput({ rmbPressed: true, aimTargetWorld: { x: 0, y: 1.0, z: -2 } }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    for (let i = 0; i < 36; i++) {
      stepSimulation(sim, emptyInput(), stats, simSettings, events, 1 / 120);
    }

    // 2. Dash through (80 dmg, total 125, resets Shift)
    stepSimulation(
      sim,
      emptyInput({ shiftPressed: true }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    for (let i = 0; i < 40; i++) {
      stepSimulation(sim, emptyInput(), stats, simSettings, events, 1 / 120);
    }
    expect(sim.bots[0].hp).toBe(150);

    // 3. Turn 180 deg and Spinning Kick back through (75 dmg -> 75 HP left, applies mark)
    sim.player.yaw = Math.PI;
    stepSimulation(
      sim,
      emptyInput({ kickPressed: true }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    for (let i = 0; i < 140; i++) {
      stepSimulation(sim, emptyInput(), stats, simSettings, events, 1 / 120);
    }
    expect(sim.bots[0].hp).toBe(75);
    expect(sim.bots[0].vibraniumMarkRemaining).toBeGreaterThan(0);

    // 4. Spirit Rend finisher (80 dmg -> 0 HP!)
    sim.player.yaw = 0;
    stepSimulation(
      sim,
      emptyInput({ shiftPressed: true }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    for (let i = 0; i < 40; i++) {
      stepSimulation(sim, emptyInput(), stats, simSettings, events, 1 / 120);
    }

    expect(sim.bots[0].alive).toBe(false);
    expect(killedTtk).not.toBeNull();
  });

  it('supports Subtle Step 10 m/s wall climbing and mid-air double jump after wall detach', () => {
    const sim = createSimulation('wall_dive_arena', stats, 275);
    // Place BP right next to wall-run-left (x = -16.5..-15, z = -2..10, maxY = 6.5), clear of step-box-left
    sim.player.pos = { x: -14.48, y: 0, z: 6 };
    sim.player.yaw = Math.PI / 2; // facing -X toward the wall

    let latched = false;
    let doubleJumped = false;
    const events: SimEvents = {
      onWallLatch: () => {
        latched = true;
      },
      onJump: (isDouble) => {
        if (isDouble) doubleJumped = true;
      },
    };

    // Hold Space + W into the wall for 0.25s -> should latch & climb up
    for (let i = 0; i < 30; i++) {
      stepSimulation(
        sim,
        emptyInput({ moveForward: 1, jumpHeld: true }),
        stats,
        simSettings,
        events,
        1 / 120
      );
    }

    expect(latched).toBe(true);
    expect(sim.player.isWallRunning).toBe(true);
    expect(sim.player.pos.y).toBeGreaterThan(1.0);

    // Release Space to detach from wall
    stepSimulation(
      sim,
      emptyInput({ jumpHeld: false }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    expect(sim.player.isWallRunning).toBe(false);
    expect(sim.player.doubleJumpAvailable).toBe(true);

    // Press Space mid-air -> should trigger Double Jump + somersault flip timer
    stepSimulation(
      sim,
      emptyInput({ jumpPressed: true, jumpHeld: true }),
      stats,
      simSettings,
      events,
      1 / 120
    );
    expect(doubleJumped).toBe(true);
    expect(sim.player.doubleJumpFlipTimer).toBeGreaterThan(0.35);
    expect(sim.player.doubleJumpAvailable).toBe(false);
  });
});
