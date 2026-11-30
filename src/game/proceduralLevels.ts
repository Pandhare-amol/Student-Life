/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Hazard, LevelBlueprint, Pickup, Platform } from './types';

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBrick(id: string, x: number, y: number, w: number, h = 64): Platform {
  return {
    id,
    x,
    y,
    w,
    h,
    kind: 'brick',
    originX: x,
    originY: y,
    crackLevel: 0,
  };
}

function makeWord(
  id: string,
  x: number,
  y: number,
  label: string,
  w?: number,
  h = 62,
  unpredictableBreak = false,
  mirageOpts?: { mirage?: boolean; flipLabel?: string }
): Platform {
  const width = w ?? Math.max(150, label.length * 24 + 44);
  return {
    id,
    x,
    y,
    w: width,
    h,
    kind: 'word',
    label,
    originX: x,
    originY: y,
    crackLevel: 0,
    unpredictableBreak,
    mirage: mirageOpts?.mirage,
    flipLabel: mirageOpts?.flipLabel,
    flipped: false,
  };
}

function makeShatter(
  id: string,
  x: number,
  y: number,
  label: string,
  w?: number,
  triggerOnApproach = false,
  delay = 0.35
): Platform {
  const width = w ?? Math.max(130, label.length * 23 + 36);
  return {
    id,
    x,
    y,
    w: width,
    h: 58,
    kind: 'shatter',
    label,
    shatterDelay: delay,
    shatterTriggerOnApproach: triggerOnApproach,
    triggered: false,
    triggerTimer: 0,
    broken: false,
    respawnTimer: 0,
    originX: x,
    originY: y,
    crackLevel: triggerOnApproach ? 1 : 0,
    unpredictableBreak: true,
  };
}

function makeMoving(
  id: string,
  x: number,
  y: number,
  w: number,
  label: string,
  axis: 'x' | 'y',
  range: number,
  speed: number,
  phase = 0
): Platform {
  return {
    id,
    x,
    y,
    w,
    h: 46,
    kind: 'moving',
    label,
    moveAxis: axis,
    moveRange: range,
    moveSpeed: speed,
    movePhase: phase,
    originX: x,
    originY: y,
    vx: 0,
    vy: 0,
    crackLevel: 0,
  };
}

function makeBouncy(id: string, x: number, y: number, label: string, w = 135): Platform {
  return {
    id,
    x,
    y,
    w,
    h: 44,
    kind: 'bouncy',
    label,
    originX: x,
    originY: y,
  };
}

function makeGoal(id: string, x: number, y: number, label: string): Platform {
  return {
    id,
    x,
    y,
    w: 260,
    h: 72,
    kind: 'goal',
    label,
    originX: x,
    originY: y,
  };
}

function makeCoin(id: string, x: number, y: number, bobPhase: number): Pickup {
  return {
    id,
    kind: 'coin',
    x,
    y,
    r: 14,
    collected: false,
    bobPhase,
  };
}

function makeCoinArc(
  prefix: string,
  startX: number,
  y: number,
  count: number,
  rng: () => number,
  spacing = 46,
  arcHeight = 28
): Pickup[] {
  const list: Pickup[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const arc = Math.sin(t * Math.PI) * arcHeight;
    list.push(makeCoin(`${prefix}_${i}`, startX + i * spacing, y - arc, rng() * Math.PI * 2));
  }
  return list;
}

function makeCoffee(id: string, x: number, y: number, bobPhase: number): Pickup {
  return {
    id,
    kind: 'coffee',
    x,
    y,
    r: 17,
    collected: false,
    bobPhase,
  };
}

function makeCheckpoint(id: string, x: number, y: number): Pickup {
  return {
    id,
    kind: 'checkpoint',
    x,
    y,
    r: 22,
    collected: false,
    bobPhase: 0,
  };
}

function makeBossPage(id: string, x: number, y: number, label: string, bobPhase: number): Pickup {
  return {
    id,
    kind: 'boss_page',
    x,
    y,
    r: 18,
    collected: false,
    bobPhase,
    label,
  };
}

function makeHazard(
  id: string,
  kind: Hazard['kind'],
  x: number,
  y: number,
  opts: Partial<Hazard> = {}
): Hazard {
  const defaults: Record<
    Hazard['kind'],
    { w: number; h: number; damage: number; stompable: boolean; lethal: boolean }
  > = {
    paper_plane: { w: 46, h: 24, damage: 15, stompable: false, lethal: false },
    book_stack: { w: 46, h: 48, damage: 16, stompable: true, lethal: false },
    alarm_clock: { w: 42, h: 44, damage: 34, stompable: false, lethal: false },
    clock_trap: { w: 58, h: 58, damage: 38, stompable: false, lethal: false },
    rocket: { w: 52, h: 24, damage: 34, stompable: false, lethal: false },
    distraction: { w: 54, h: 38, damage: 16, stompable: false, lethal: false },
    rejection_stamp: { w: 62, h: 40, damage: 20, stompable: false, lethal: false },
    deadline_blade: { w: 48, h: 48, damage: 26, stompable: false, lethal: false },
    falling_grade: { w: 42, h: 44, damage: 18, stompable: false, lethal: false },
    pencil: { w: 18, h: 46, damage: 16, stompable: false, lethal: false },
    shockwave: { w: 46, h: 28, damage: 18, stompable: false, lethal: false },
    paper_leak: { w: 48, h: 40, damage: 24, stompable: false, lethal: false },
    server_crash: { w: 58, h: 42, damage: 22, stompable: false, lethal: false },
    fee_hike: { w: 52, h: 44, damage: 24, stompable: false, lethal: false },
  };
  const d = defaults[kind];
  return {
    id,
    kind,
    x,
    y,
    w: opts.w ?? d.w,
    h: opts.h ?? d.h,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    originX: x,
    originY: y,
    patrolRange: opts.patrolRange ?? 100,
    label: opts.label,
    phase: opts.phase ?? 0,
    damage: opts.damage ?? d.damage,
    active: true,
    stompable: opts.stompable ?? d.stompable,
    telegraphTimer: opts.telegraphTimer ?? 0,
    lethal: opts.lethal ?? d.lethal,
    homing: opts.homing ?? false,
    angle: opts.angle ?? 0,
    splitDone: false,
  };
}

const LEVEL_WORDS = [
  'SCHOOL', 'COLLEGE', 'COMPETITIVE EXAMS', '1ST ATTEMPT', '2ND ATTEMPT',
  '3RD ATTEMPT', '4TH ATTEMPT', 'SKIPPED CLASS', 'ASSIGNMENT', 'UNIT TEST',
  'PRACTICALS', 'EASY PASS', 'DEADLINE', 'BACKLOG', 'INTERNSHIP', 'PROJECT',
  'FINAL EXAM', 'JOB INTERVIEW', 'MERIT LIST', 'PORTFOLIO', 'SYLLABUS', 'CUTOFF',
];

const SHATTER_LABELS = [
  'JOB',
  'EASY PASS',
  'MERIT LIST',
  'SCHOLARSHIP',
  'ALL-NIGHTER',
  'VACANCY',
  'SHORTCUT',
  'OFFER?',
];

const BLUEPRINT_CACHE = new Map<number, LevelBlueprint>();
const MAX_CACHED_BLUEPRINTS = 24;

function cloneBlueprint(bp: LevelBlueprint): LevelBlueprint {
  return {
    ...bp,
    platforms: bp.platforms.map((p) => ({ ...p })),
    hazards: bp.hazards.map((h) => ({ ...h })),
    pickups: bp.pickups.map((pk) => ({ ...pk })),
    boss: bp.boss ? { ...bp.boss } : undefined,
  };
}

export function generateLevel(levelNumber: number): LevelBlueprint {
  const clampedNum = Math.max(1, Math.min(10000, levelNumber));
  const cached = BLUEPRINT_CACHE.get(clampedNum);
  if (cached) {
    return cloneBlueprint(cached);
  }
  const worldNum = Math.floor((clampedNum - 1) / 100) + 1;
  const localLevel = ((clampedNum - 1) % 100) + 1;
  const rng = createRng(clampedNum * 2654435761 + 1013904223);

  let uidIdx = 0;
  const nextId = (prefix: string) => {
    uidIdx += 1;
    return `l${clampedNum}_${prefix}_${uidIdx}`;
  };

  const themes: Array<LevelBlueprint['theme']> = ['school', 'college', 'exams', 'career', 'success'];
  const theme = themes[(worldNum - 1) % themes.length];

  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const pickups: Pickup[] = [];

  let cursorX = 60;
  let cursorY = 415;

  // Starting Brick / Word tower like the video!
  if (clampedNum === 1) {
    platforms.push(makeBrick(nextId('start'), 60, 415, 190, 145));
    platforms.push(makeWord(nextId('school'), 340, 405, 'SCHOOL', 210));
    platforms.push(makeWord(nextId('college'), 645, 375, 'COLLEGE', 235));
    // Iconic video trap: JOB shatters right before the student lands, catching onto COMPETITIVE EXAMS below!
    platforms.push(makeShatter(nextId('job_decoy'), 965, 330, 'JOB', 165, true, 0.08));
    platforms.push(makeWord(nextId('comp_exams'), 1045, 435, 'COMPETITIVE EXAMS', 360));
    hazards.push(
      makeHazard(nextId('leak_intro'), 'paper_leak', 1270, 345, {
        vx: -85,
        vy: 0,
        patrolRange: 75,
        label: 'PAPER LEAK',
      })
    );
    pickups.push(makeCoffee(nextId('coffee_0'), 755, 330, rng() * Math.PI * 2));
    pickups.push(makeCheckpoint(nextId('cp_0'), 1225, 435));
    cursorX = 1405;
    cursorY = 395;
  } else {
    platforms.push(makeBrick(nextId('start'), 60, 415, 185, 140));
    platforms.push(
      makeWord(
        nextId('intro_w'),
        335,
        395,
        clampedNum === 2 ? 'COLLEGE' : clampedNum === 3 ? 'COMPETITIVE EXAMS' : `LEVEL ${clampedNum}`,
        230
      )
    );
    pickups.push(makeCoffee(nextId('coffee_0'), 450, 345, rng() * Math.PI * 2));
    cursorX = 565;
    cursorY = 395;
  }

  const segmentCount = 8 + Math.min(14, Math.floor(clampedNum / 25));
  const hazardSpeedScale = 1 + Math.min(0.65, clampedNum * 0.00015);
  let checkpointPlaced = clampedNum === 1;

  for (let i = 0; i < segmentCount; i++) {
    const rawGap = 86 + Math.min(48, clampedNum * 0.03) + rng() * 40;

    // If gap is large, insert properly spaced intermediate temporary & moving steps so zero platforms overlap
    if (rawGap > 112) {
      const bridgeY = Math.max(235, Math.min(415, cursorY + (rng() * 34 - 17)));
      cursorX += 80 + rng() * 18;
      const tempStep = makeShatter(nextId('temp_step'), cursorX, bridgeY, 'TEMP STEP', 128, false, 0.68);
      platforms.push(tempStep);
      pickups.push(makeCoin(nextId('mid_coin'), cursorX + 60, bridgeY - 45, rng() * Math.PI * 2));
      cursorX += tempStep.w;

      if (i > 0 && rng() < 0.6) {
        const moveRange = 34;
        const moveY = Math.max(230, Math.min(410, bridgeY + (rng() * 28 - 14)));
        cursorX += 76 + moveRange;
        const movableStep = makeMoving(
          nextId('movable_step'),
          cursorX,
          moveY,
          134,
          'MOVING STEP',
          'x',
          moveRange,
          1.2,
          rng() * Math.PI
        );
        platforms.push(movableStep);
        cursorX += movableStep.w + moveRange;
        cursorY = moveY;
      } else {
        cursorY = bridgeY;
      }
      cursorX += 80 + rng() * 20;
    } else {
      cursorX += rawGap;
    }

    const waveY = 295 + Math.sin(clampedNum * 0.37 + i * 1.35) * 85;
    // Cap upward step from previous walkable platform so every jump is well within reach
    cursorY = Math.max(225, Math.min(425, Math.max(cursorY - 125, Math.min(cursorY + 135, waveY))));

    const word = LEVEL_WORDS[(clampedNum + i * 3) % LEVEL_WORDS.length];
    const roll = rng();

    // Every level has shatter platforms, including approach traps with safety recovery paths
    if (roll < 0.28 || (clampedNum === 1 && i === 0) || (clampedNum === 1 && i === 2)) {
      const shLabel = SHATTER_LABELS[(clampedNum + i) % SHATTER_LABELS.length];
      const approachTrap = shLabel === 'JOB' || shLabel === 'SHORTCUT' || shLabel === 'OFFER?' || rng() < 0.45;
      const sh = makeShatter(
        nextId('shatter'),
        cursorX,
        cursorY,
        shLabel,
        undefined,
        approachTrap,
        approachTrap ? 0.1 + rng() * 0.16 : 0.28 + rng() * 0.22
      );
      platforms.push(sh);

      // If it breaks on approach, provide a lower/forward recovery platform like COMPETITIVE EXAMS!
      if (approachTrap) {
        const catchWord = i % 2 === 0 ? '2ND ATTEMPT' : '4TH ATTEMPT';
        const catchPlat = makeWord(nextId('catch'), cursorX + 75, Math.min(440, cursorY + 95), catchWord, 250);
        platforms.push(catchPlat);
        pickups.push(...makeCoinArc(nextId('coins'), cursorX + 20, cursorY - 65, 3, rng));
        cursorX = catchPlat.x + catchPlat.w;
        cursorY = catchPlat.y;
      } else {
        pickups.push(...makeCoinArc(nextId('coins'), cursorX + 20, cursorY - 60, 3, rng));
        cursorX += sh.w;
      }
    } else if (roll < 0.48 && (clampedNum > 1 || i > 2)) {
      const axis = i % 2 === 0 ? 'x' : 'y';
      const mvRange = axis === 'x' ? 42 + (clampedNum % 20) : 52 + (clampedNum % 28);
      if (axis === 'x') {
        cursorX += mvRange;
      }
      const mv = makeMoving(
        nextId('move'),
        cursorX,
        cursorY,
        165,
        word,
        axis,
        mvRange,
        1.45 + Math.min(1.4, clampedNum * 0.0004),
        rng() * Math.PI * 2
      );
      platforms.push(mv);
      pickups.push(makeCoin(nextId('coin'), cursorX + 82, cursorY - 70, rng() * Math.PI * 2));
      cursorX += mv.w + (axis === 'x' ? mvRange : 0);
    } else if (roll < 0.62) {
      const b = makeBouncy(nextId('bouncy'), cursorX, Math.min(415, cursorY + 35), 'CHAI BOOST', 142);
      platforms.push(b);
      pickups.push(...makeCoinArc(nextId('coins'), cursorX + 22, cursorY - 95, 3, rng));
      cursorX += b.w;
    } else {
      const isMirageTrap = i > 1 && rng() < 0.24;
      const miragePairs: Array<[string, string]> = [
        ['EASY PASS', 'PAPER LEAK!'],
        ['MERIT LIST', 'COURT STAY!'],
        ['SCHOLARSHIP', 'FEE HIKE!'],
        ['DREAM JOB', 'CANCELLED!'],
        ['DIRECT PASS', 'RE-EXAM!'],
      ];
      const pair = miragePairs[(clampedNum + i) % miragePairs.length];
      const baseLabel = isMirageTrap ? pair[0] : word;
      const flipLabel = isMirageTrap ? pair[1] : undefined;
      const unpredictable = !isMirageTrap && rng() < 0.34;
      const wPlat = makeWord(
        nextId('word'),
        cursorX,
        cursorY,
        baseLabel,
        isMirageTrap ? 215 : undefined,
        62,
        unpredictable,
        isMirageTrap ? { mirage: true, flipLabel } : undefined
      );
      platforms.push(wPlat);
      pickups.push(...makeCoinArc(nextId('coins'), cursorX + 25, cursorY - 55, 3, rng));

      // Guaranteed mid-level checkpoint or periodic checkpoints every 3-4 segments
      const midIdx = Math.floor(segmentCount / 2);
      if ((!checkpointPlaced && i >= midIdx) || (i > 0 && i % 3 === 0)) {
        checkpointPlaced = true;
        pickups.push(makeCheckpoint(nextId('cp'), cursorX + wPlat.w / 2, cursorY));
      } else if (i % 3 === 2) {
        pickups.push(makeCoffee(nextId('coffee'), cursorX + wPlat.w / 2, cursorY - 42, rng() * Math.PI * 2));
      }

      // Hazards: Paper Leaks, Server Crashes, Fee Hikes, Clocks, Rockets, Book Stacks, Paper Planes
      if (wPlat.w >= 175) {
        const hRoll = rng();
        if (hRoll < 0.22) {
          hazards.push(
            makeHazard(nextId('paper_leak'), 'paper_leak', cursorX + wPlat.w * 0.56, cursorY - 82, {
              vx: (i % 2 === 0 ? -1 : 1) * (92 * hazardSpeedScale),
              vy: 0,
              patrolRange: Math.max(48, wPlat.w * 0.4),
              phase: rng() * Math.PI * 2,
              label: 'PAPER LEAK',
            })
          );
        } else if (hRoll < 0.36 && wPlat.w >= 195) {
          const isServer = rng() < 0.52;
          hazards.push(
            makeHazard(
              nextId(isServer ? 'server_crash' : 'fee_hike'),
              isServer ? 'server_crash' : 'fee_hike',
              cursorX + wPlat.w * 0.58 - 24,
              cursorY - (isServer ? 50 : 48),
              {
                vx: (i % 2 === 0 ? 1 : -1) * (80 * hazardSpeedScale),
                patrolRange: Math.max(26, wPlat.w * 0.34 - 24),
                phase: rng() * Math.PI * 2,
                label: isServer ? 'SERVER DOWN' : 'FEE HIKE',
              }
            )
          );
        } else if (hRoll < 0.52 && wPlat.w >= 195) {
          // Spinning clock trap or patrolling alarm clock with safe landing margin
          const isTrap = rng() < 0.55;
          hazards.push(
            makeHazard(
              nextId(isTrap ? 'clock_trap' : 'alarm_clock'),
              isTrap ? 'clock_trap' : 'alarm_clock',
              cursorX + wPlat.w * 0.62 - 22,
              cursorY - (isTrap ? 64 : 44),
              {
                vx: isTrap ? 0 : (i % 2 === 0 ? 1 : -1) * (82 * hazardSpeedScale),
                patrolRange: Math.max(20, wPlat.w * 0.32 - 24),
                phase: rng() * Math.PI * 2,
                lethal: false,
              }
            )
          );
        } else if (hRoll < 0.72) {
          // Rocket projectile flying across gap/platform with fair telegraph
          hazards.push(
            makeHazard(nextId('rocket'), 'rocket', cursorX + wPlat.w + 260, cursorY - 52, {
              vx: -(225 * hazardSpeedScale),
              vy: 0,
              patrolRange: 520,
              phase: rng() * Math.PI * 2,
              lethal: false,
              homing: clampedNum >= 8 && rng() < 0.35,
              telegraphTimer: 1.15,
              label: 'DEADLINE',
            })
          );
        } else if (hRoll < 0.88) {
          hazards.push(
            makeHazard(nextId('book'), 'book_stack', cursorX + wPlat.w / 2 - 20, cursorY - 48, {
              vx: (i % 2 === 0 ? 1 : -1) * (76 * hazardSpeedScale),
              patrolRange: Math.max(40, wPlat.w / 2 - 38),
              label: 'EXAM',
              phase: rng() * Math.PI * 2,
            })
          );
        } else {
          hazards.push(
            makeHazard(nextId('plane'), 'paper_plane', cursorX + wPlat.w + 90, cursorY - 78, {
              vx: -(165 * hazardSpeedScale),
              patrolRange: 250,
              phase: rng() * Math.PI * 2,
            })
          );
        }
      }

      cursorX += wPlat.w;
    }
  }

  // Boss milestone checks
  const isMilestone =
    [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 7500, 10000].includes(clampedNum) ||
    clampedNum === 10000;
  const arenaX = cursorX + 95;
  const arenaWidth = 660;

  if (isMilestone) {
    platforms.push(makeBrick(nextId('arena'), arenaX, 415, arenaWidth, 120));
    platforms.push(makeWord(nextId('arena_a'), arenaX + 80, 285, 'THE HAND A', 145, 36));
    platforms.push(makeWord(nextId('arena_b'), arenaX + 430, 285, 'THE HAND B', 145, 36));

    pickups.push(makeBossPage(nextId('key1'), arenaX + 150, 235, 'KEY 1', rng() * Math.PI * 2));
    pickups.push(makeBossPage(nextId('key2'), arenaX + 330, 355, 'KEY 2', rng() * Math.PI * 2));
    pickups.push(makeBossPage(nextId('key3'), arenaX + 500, 235, 'KEY 3', rng() * Math.PI * 2));

    cursorX = arenaX + arenaWidth + 85;
  } else {
    cursorX += 90;
  }

  // Fallback checkpoint on catch/word platform if random rolls never hit a word segment near midpoint
  if (!checkpointPlaced) {
    const safeMidPlat =
      platforms.find((p) => (p.kind === 'word' || p.kind === 'brick') && p.x > 420 && !p.mirage) ??
      platforms[1];
    if (safeMidPlat) {
      pickups.push(makeCheckpoint(nextId('cp_mid'), safeMidPlat.x + safeMidPlat.w * 0.5, safeMidPlat.y));
    }
  }

  platforms.push(
    makeGoal(
      nextId('goal'),
      cursorX,
      395,
      clampedNum === 10000 ? 'THE ULTIMATE SUCCESS' : `LVL ${clampedNum} CLEARED`
    )
  );

  const built: LevelBlueprint = {
    index: clampedNum,
    slug: `level_${clampedNum}`,
    title: `Level ${clampedNum} · World ${worldNum}-${localLevel}`,
    subtitle: isMilestone ? '★★★ BOSS MILESTONE ENCOUNTER ★★★' : `Survival Challenge #${clampedNum}`,
    theme,
    length: cursorX + 440,
    startX: 135,
    startY: 340,
    platforms,
    hazards,
    pickups,
    introSpeech:
      clampedNum === 1
        ? 'Wait... why is Authority changing the rules?!'
        : `Level ${clampedNum} — Watch out for Paper Leaks & Authority!`,
    boss: isMilestone
      ? {
          name: `Exam Authority Hand (Milestone #${clampedNum})`,
          subtitle: 'Collect all 3 Keys while surviving Paper Leaks, Rule Changes & Slams!',
          arenaX,
          arenaWidth,
          hp: 3,
          maxHp: 3,
          pagesRequired: 3,
        }
      : undefined,
  };

  if (BLUEPRINT_CACHE.size >= MAX_CACHED_BLUEPRINTS) {
    const oldestKey = BLUEPRINT_CACHE.keys().next().value;
    if (oldestKey !== undefined) BLUEPRINT_CACHE.delete(oldestKey);
  }
  BLUEPRINT_CACHE.set(clampedNum, built);
  return cloneBlueprint(built);
}
