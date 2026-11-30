import { Hazard, LevelBlueprint, Pickup, Platform } from './types';

let uidCounter = 1;
function uid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}`;
}

function makeBrick(x: number, y: number, w: number, h = 64): Platform {
  return {
    id: uid('brick'),
    x,
    y,
    w,
    h,
    kind: 'brick',
    originX: x,
    originY: y,
  };
}

function makeWord(x: number, y: number, label: string, w?: number, h = 62): Platform {
  const width = w ?? Math.max(150, label.length * 24 + 44);
  return {
    id: uid('word'),
    x,
    y,
    w: width,
    h,
    kind: 'word',
    label,
    originX: x,
    originY: y,
  };
}

function makeShatter(
  x: number,
  y: number,
  label: string,
  w?: number,
  triggerOnApproach = false,
  delay = 0.45
): Platform {
  const width = w ?? Math.max(130, label.length * 23 + 36);
  return {
    id: uid('shatter'),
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
  };
}

function makeMoving(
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
    id: uid('move'),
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
  };
}

function makeBouncy(x: number, y: number, label: string, w = 135): Platform {
  return {
    id: uid('bouncy'),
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

function makeGoal(x: number, y: number, label: string): Platform {
  return {
    id: uid('goal'),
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

function makeCoin(x: number, y: number): Pickup {
  return {
    id: uid('coin'),
    kind: 'coin',
    x,
    y,
    r: 14,
    collected: false,
    bobPhase: Math.random() * Math.PI * 2,
  };
}

function makeCoinArc(startX: number, y: number, count: number, spacing = 46, arcHeight = 28): Pickup[] {
  const list: Pickup[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const arc = Math.sin(t * Math.PI) * arcHeight;
    list.push(makeCoin(startX + i * spacing, y - arc));
  }
  return list;
}

function makeCoffee(x: number, y: number): Pickup {
  return {
    id: uid('coffee'),
    kind: 'coffee',
    x,
    y,
    r: 17,
    collected: false,
    bobPhase: Math.random() * Math.PI * 2,
  };
}

function makeCheckpoint(x: number, y: number): Pickup {
  return {
    id: uid('cp'),
    kind: 'checkpoint',
    x,
    y,
    r: 22,
    collected: false,
    bobPhase: 0,
  };
}

function makeBossPage(x: number, y: number, label: string): Pickup {
  return {
    id: uid('page'),
    kind: 'boss_page',
    x,
    y,
    r: 18,
    collected: false,
    bobPhase: Math.random() * Math.PI * 2,
    label,
  };
}

function makeHazard(
  kind: Hazard['kind'],
  x: number,
  y: number,
  opts: Partial<Hazard> = {}
): Hazard {
  const defaults: Record<Hazard['kind'], { w: number; h: number; damage: number; stompable: boolean; lethal?: boolean }> = {
    paper_plane: { w: 46, h: 24, damage: 14, stompable: false },
    book_stack: { w: 46, h: 48, damage: 16, stompable: true },
    alarm_clock: { w: 40, h: 42, damage: 100, stompable: false, lethal: true },
    clock_trap: { w: 58, h: 58, damage: 100, stompable: false, lethal: true },
    rocket: { w: 52, h: 24, damage: 100, stompable: false, lethal: true },
    distraction: { w: 54, h: 38, damage: 16, stompable: false },
    rejection_stamp: { w: 62, h: 40, damage: 18, stompable: false },
    deadline_blade: { w: 48, h: 48, damage: 20, stompable: false },
    falling_grade: { w: 42, h: 44, damage: 16, stompable: false },
    pencil: { w: 18, h: 46, damage: 18, stompable: false },
    shockwave: { w: 46, h: 28, damage: 20, stompable: false },
    paper_leak: { w: 48, h: 40, damage: 22, stompable: false },
    server_crash: { w: 58, h: 42, damage: 20, stompable: false },
    fee_hike: { w: 52, h: 44, damage: 22, stompable: false },
  };
  const d = defaults[kind];
  return {
    id: uid(kind),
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
    phase: opts.phase ?? Math.random() * Math.PI * 2,
    damage: opts.damage ?? d.damage,
    active: true,
    stompable: opts.stompable ?? d.stompable,
    telegraphTimer: opts.telegraphTimer ?? 0,
    lethal: opts.lethal ?? d.lethal,
    homing: opts.homing,
    angle: opts.angle,
  };
}

export function buildStoryLevel(levelNumber: number): LevelBlueprint {
  switch (levelNumber) {
    case 1:
      return buildLevel1School();
    case 2:
      return buildLevel2College();
    case 3:
      return buildLevel3CompetitiveExams();
    case 4:
      return buildLevel4Career();
    case 5:
    default:
      return buildLevel5Success();
  }
}

function buildLevel1School(): LevelBlueprint {
  const platforms: Platform[] = [
    makeBrick(60, 420, 190, 140),
    makeWord(345, 405, 'SCHOOL', 220),
    makeWord(670, 360, 'HOMEWORK', 235),
    makeShatter(1010, 325, 'SKIPPED CLASS', 210, false, 0.55),
    makeWord(1325, 375, 'ATTENDANCE', 265),
    makeBrick(1690, 340, 150),
    makeWord(1940, 385, 'POP QUIZ', 220),
    makeMoving(2260, 345, 160, 'BUS RIDE', 'x', 80, 1.4),
    makeWord(2530, 375, 'REPORT CARD', 260),
    // Boss arena
    makeBrick(2880, 415, 620, 120),
    makeWord(2960, 290, 'DESK A', 135, 36),
    makeWord(3280, 290, 'DESK B', 135, 36),
    makeGoal(3560, 395, 'GRADUATE SCHOOL'),
  ];

  const pickups: Pickup[] = [
    ...makeCoinArc(240, 330, 3),
    ...makeCoinArc(580, 300, 3),
    makeCoffee(785, 315),
    ...makeCoinArc(1050, 250, 3),
    makeCheckpoint(1450, 375),
    ...makeCoinArc(1720, 265, 3),
    makeCoffee(2040, 340),
    ...makeCoinArc(2290, 260, 3),
    makeCheckpoint(2650, 375),
    // Boss pages to collect during School Boss
    makeBossPage(3025, 240, 'MATH'),
    makeBossPage(3190, 355, 'SCIENCE'),
    makeBossPage(3345, 240, 'HISTORY'),
  ];

  const hazards: Hazard[] = [
    makeHazard('book_stack', 760, 312, { vx: 58, patrolRange: 65, label: 'HW' }),
    makeHazard('paper_plane', 1200, 265, { vx: -135, patrolRange: 260 }),
    makeHazard('alarm_clock', 1420, 333, { vx: 70, patrolRange: 75 }),
    makeHazard('book_stack', 2020, 337, { vx: -72, patrolRange: 65, label: 'QUIZ' }),
    makeHazard('paper_plane', 2460, 255, { vx: -155, patrolRange: 240 }),
    makeHazard('alarm_clock', 2610, 333, { vx: 80, patrolRange: 80 }),
  ];

  return {
    index: 1,
    slug: 'school',
    title: 'Level 1 · School Life',
    subtitle: 'Homework, Morning Bells & The Pop Quiz',
    theme: 'school',
    length: 3900,
    startX: 135,
    startY: 360,
    platforms,
    hazards,
    pickups,
    introSpeech: 'Wait... where do I go?!',
    boss: {
      name: 'The Surprise Pop Quiz',
      subtitle: 'Collect 3 Study Pages while dodging falling F-Grades!',
      arenaX: 2880,
      arenaWidth: 620,
      hp: 3,
      maxHp: 3,
      pagesRequired: 3,
    },
  };
}

function buildLevel2College(): LevelBlueprint {
  const platforms: Platform[] = [
    makeWord(60, 415, 'COLLEGE', 235),
    makeWord(395, 375, 'ASSIGNMENTS', 270),
    makeShatter(770, 335, 'ALL-NIGHTER', 210, false, 0.45),
    makeWord(1080, 370, 'PRACTICALS', 250),
    makeMoving(1435, 345, 155, 'LAB', 'y', 55, 1.8),
    makeWord(1690, 320, 'PROJECTS', 235),
    makeBouncy(2030, 390, 'CHAI BREAK', 150),
    makeWord(2275, 295, 'INTERNSHIP', 245),
    makeShatter(2615, 340, 'SLEEP', 165, false, 0.35),
    makeWord(2875, 380, 'SEMESTER', 235),
    // Boss arena
    makeBrick(3200, 415, 650, 120),
    makeWord(3280, 285, 'VIVA A', 140, 36),
    makeWord(3620, 285, 'VIVA B', 140, 36),
    makeGoal(3910, 395, 'DEGREE EARNED'),
  ];

  const pickups: Pickup[] = [
    ...makeCoinArc(310, 315, 3),
    makeCoffee(525, 330),
    ...makeCoinArc(810, 260, 3),
    makeCheckpoint(1200, 370),
    ...makeCoinArc(1465, 230, 3),
    makeCoffee(1810, 275),
    ...makeCoinArc(2095, 220, 4),
    makeCheckpoint(2395, 295),
    ...makeCoinArc(2650, 260, 3),
    makeBossPage(3350, 235, 'CODE'),
    makeBossPage(3525, 355, 'REPORT'),
    makeBossPage(3690, 235, 'SLIDES'),
  ];

  const hazards: Hazard[] = [
    makeHazard('distraction', 530, 290, { vx: -95, patrolRange: 110, label: 'REELS' }),
    makeHazard('book_stack', 1170, 322, { vx: 82, patrolRange: 80, label: 'LABS' }),
    makeHazard('paper_plane', 1640, 235, { vx: -165, patrolRange: 260 }),
    makeHazard('distraction', 1800, 245, { vx: 90, patrolRange: 95, label: 'GAMING' }),
    makeHazard('alarm_clock', 2380, 253, { vx: 95, patrolRange: 85 }),
    makeHazard('book_stack', 2980, 332, { vx: -90, patrolRange: 75, label: 'EXAMS' }),
  ];

  return {
    index: 2,
    slug: 'college',
    title: 'Level 2 · College Life',
    subtitle: 'All-Nighters, Distractions & Semester Viva',
    theme: 'college',
    length: 4250,
    startX: 135,
    startY: 350,
    platforms,
    hazards,
    pickups,
    introSpeech: 'Assignments due at 11:59 PM!',
    boss: {
      name: 'The Semester Viva Panel',
      subtitle: 'Gather 3 Project Sheets before the Fate Hand stamps your Viva!',
      arenaX: 3200,
      arenaWidth: 650,
      hp: 3,
      maxHp: 3,
      pagesRequired: 3,
    },
  };
}

function buildLevel3CompetitiveExams(): LevelBlueprint {
  // Directly inspired by the uploaded video:
  // COLLEGE -> jump for JOB -> JOB SHATTERS! -> land on COMPETITIVE EXAMS -> 1ST ATTEMPT -> ... -> 4TH ATTEMPT!
  const platforms: Platform[] = [
    makeWord(60, 415, 'COLLEGE', 225),
    // Iconic shattering JOB decoy platform!
    makeShatter(395, 375, 'JOB', 165, true, 0.08),
    // Safety catch below & forward just like the video!
    makeWord(520, 435, 'COMPETITIVE EXAMS', 360),
    makeWord(985, 385, '1ST ATTEMPT', 245),
    makeShatter(1335, 345, '2ND ATTEMPT', 230, false, 0.42),
    makeMoving(1675, 360, 185, '3RD ATTEMPT', 'y', 55, 2.0),
    makeWord(1975, 395, '4TH ATTEMPT', 255),
    makeBouncy(2330, 405, 'MOCK TEST', 150),
    makeWord(2580, 305, 'SYLLABUS', 230),
    makeWord(2915, 365, 'CUTOFF', 200),
    // Boss arena
    makeBrick(3220, 415, 680, 120),
    makeWord(3300, 285, 'RANK A', 140, 36),
    makeWord(3675, 285, 'RANK B', 140, 36),
    makeGoal(3965, 395, 'CLEARED CUTOFF!'),
  ];

  const pickups: Pickup[] = [
    ...makeCoinArc(320, 300, 2),
    makeCoffee(710, 390),
    ...makeCoinArc(1050, 325, 3),
    makeCheckpoint(1145, 385),
    ...makeCoinArc(1400, 270, 3),
    makeCoffee(2085, 345),
    ...makeCoinArc(2390, 230, 4),
    makeCheckpoint(2700, 305),
    ...makeCoinArc(2965, 295, 3),
    makeBossPage(3370, 235, 'QUANT'),
    makeBossPage(3540, 355, 'LOGIC'),
    makeBossPage(3745, 235, 'VERBAL'),
    makeBossPage(3540, 210, 'ESSAY'),
  ];

  const hazards: Hazard[] = [
    makeHazard('alarm_clock', 790, 393, { vx: -95, patrolRange: 95 }),
    makeHazard('book_stack', 1100, 337, { vx: 88, patrolRange: 80, label: 'GK' }),
    makeHazard('paper_plane', 1580, 260, { vx: -185, patrolRange: 290 }),
    makeHazard('alarm_clock', 2100, 353, { vx: 105, patrolRange: 85 }),
    makeHazard('distraction', 2690, 225, { vx: -115, patrolRange: 95, label: 'DOUBT' }),
    makeHazard('deadline_blade', 3010, 315, { vx: 0, vy: 55, patrolRange: 50 }),
  ];

  return {
    index: 3,
    slug: 'exams',
    title: 'Level 3 · Competitive Exams',
    subtitle: 'Shattered Job Hopes & Multiple Attempts',
    theme: 'exams',
    length: 4320,
    startX: 135,
    startY: 350,
    platforms,
    hazards,
    pickups,
    introSpeech: 'Time to grab a JOB... right?!',
    boss: {
      name: 'The Cutoff Gatekeeper',
      subtitle: 'Collect all 4 Answer Keys while surviving the Attempt Slams!',
      arenaX: 3220,
      arenaWidth: 680,
      hp: 4,
      maxHp: 4,
      pagesRequired: 4,
    },
  };
}

function buildLevel4Career(): LevelBlueprint {
  const platforms: Platform[] = [
    makeWord(60, 415, 'RESUME', 215),
    makeWord(375, 375, 'INTERVIEWS', 255),
    makeShatter(735, 335, 'GHOSTED', 190, false, 0.4),
    makeMoving(1025, 360, 175, 'ELEVATOR', 'y', 75, 2.0),
    makeWord(1305, 315, 'SKILLS', 210),
    makeWord(1620, 375, 'DEADLINES', 245),
    makeShatter(1975, 335, 'OVERTIME', 200, false, 0.38),
    makeMoving(2275, 360, 175, 'MEETINGS', 'x', 95, 1.85),
    makeBouncy(2570, 400, 'UPSKILL', 145),
    makeWord(2810, 305, 'PORTFOLIO', 240),
    makeWord(3145, 375, 'FINAL ROUND', 250),
    // Boss arena
    makeBrick(3485, 415, 700, 120),
    makeWord(3565, 285, 'TECH A', 145, 36),
    makeWord(3950, 285, 'TECH B', 145, 36),
    makeGoal(4245, 395, 'OFFER LETTER!'),
  ];

  const pickups: Pickup[] = [
    ...makeCoinArc(290, 315, 3),
    makeCoffee(500, 330),
    ...makeCoinArc(1090, 225, 3),
    makeCheckpoint(1410, 315),
    ...makeCoinArc(1740, 315, 3),
    makeCoffee(1990, 260),
    ...makeCoinArc(2625, 225, 4),
    makeCheckpoint(2930, 305),
    ...makeCoinArc(3250, 310, 3),
    makeBossPage(3635, 235, 'DSA'),
    makeBossPage(3830, 355, 'SYSTEM'),
    makeBossPage(4020, 235, 'CULTURE'),
    makeBossPage(3830, 200, 'OFFER'),
  ];

  const hazards: Hazard[] = [
    makeHazard('rejection_stamp', 500, 335, { vx: 105, patrolRange: 90, label: 'NOPE' }),
    makeHazard('paper_plane', 940, 250, { vx: -195, patrolRange: 280 }),
    makeHazard('deadline_blade', 1410, 265, { vx: 0, vy: 62, patrolRange: 55 }),
    makeHazard('rejection_stamp', 1730, 335, { vx: -115, patrolRange: 90, label: 'REJECT' }),
    makeHazard('distraction', 2350, 240, { vx: 120, patrolRange: 100, label: 'BURNOUT' }),
    makeHazard('deadline_blade', 2930, 255, { vx: 95, patrolRange: 80 }),
    makeHazard('rejection_stamp', 3250, 335, { vx: -120, patrolRange: 95, label: 'HOLD' }),
  ];

  return {
    index: 4,
    slug: 'career',
    title: 'Level 4 · Job & Career',
    subtitle: 'Deadlines, Rejections & The Final Interview',
    theme: 'career',
    length: 4600,
    startX: 135,
    startY: 350,
    platforms,
    hazards,
    pickups,
    introSpeech: 'One offer letter is all I need!',
    boss: {
      name: 'The Final Panel Interview',
      subtitle: 'Collect all 4 Offer Tokens while dodging Rejection Stamps & Slams!',
      arenaX: 3485,
      arenaWidth: 700,
      hp: 4,
      maxHp: 4,
      pagesRequired: 4,
    },
  };
}

function buildLevel5Success(): LevelBlueprint {
  const platforms: Platform[] = [
    makeWord(60, 420, 'PERSEVERANCE', 280),
    makeBouncy(435, 410, 'MENTOR', 145),
    makeWord(675, 305, 'BREAKTHROUGH', 290),
    makeMoving(1065, 320, 175, 'GROWTH', 'y', 70, 1.9),
    makeWord(1345, 275, 'CONFIDENCE', 255),
    makeShatter(1705, 325, 'IMPOSTOR', 205, false, 0.45),
    makeWord(2010, 355, 'LEADERSHIP', 255),
    makeBouncy(2360, 395, 'PROMOTION', 160),
    makeWord(2610, 270, 'DREAMS', 210),
    makeMoving(2915, 295, 185, 'LEGACY', 'x', 85, 1.7),
    makeGoal(3225, 345, 'SUCCESS!'),
  ];

  const pickups: Pickup[] = [
    ...makeCoinArc(320, 330, 3),
    ...makeCoinArc(500, 225, 4),
    makeCoffee(820, 260),
    makeCheckpoint(1470, 275),
    ...makeCoinArc(1745, 250, 3),
    makeCoffee(2135, 310),
    ...makeCoinArc(2430, 200, 4),
    makeCheckpoint(2715, 270),
    ...makeCoinArc(2960, 210, 4),
  ];

  const hazards: Hazard[] = [
    makeHazard('distraction', 820, 220, { vx: 110, patrolRange: 105, label: 'DOUBT' }),
    makeHazard('paper_plane', 1275, 190, { vx: -190, patrolRange: 250 }),
    makeHazard('deadline_blade', 1470, 225, { vx: 0, vy: 60, patrolRange: 52 }),
    makeHazard('rejection_stamp', 2130, 315, { vx: -115, patrolRange: 95, label: 'FEAR' }),
    makeHazard('alarm_clock', 2710, 228, { vx: 110, patrolRange: 80 }),
  ];

  return {
    index: 5,
    slug: 'success',
    title: 'Level 5 · Success',
    subtitle: 'Climb Beyond Self-Doubt & Claim Your Dreams',
    theme: 'success',
    length: 3600,
    startX: 135,
    startY: 360,
    platforms,
    hazards,
    pickups,
    introSpeech: 'Final stretch — nothing stops me now!',
  };
}

const ENDLESS_WORDS = [
  'REVISION',
  'DEADLINE',
  '1ST ATTEMPT',
  '2ND ATTEMPT',
  'VIVA VOCE',
  'INTERNSHIP',
  'BACKLOG',
  'SEMESTER',
  'CUTOFF',
  'INTERVIEW',
  'HOMEWORK',
  'HUSTLE',
  '4TH ATTEMPT',
  'OFFER?',
];

export function generateEndlessChunk(
  chunkIdx: number,
  startX: number
): {
  platforms: Platform[];
  hazards: Hazard[];
  pickups: Pickup[];
  endX: number;
} {
  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const pickups: Pickup[] = [];

  let cursorX = startX;
  const segments = 4;

  for (let i = 0; i < segments; i++) {
    const gap = 95 + Math.min(75, chunkIdx * 4) + Math.random() * 45;
    cursorX += gap;

    const baseY = 300 + Math.sin((chunkIdx * segments + i) * 1.1) * 75;
    const word = ENDLESS_WORDS[(chunkIdx * segments + i) % ENDLESS_WORDS.length];
    const roll = Math.random();

    if (roll < 0.24 && chunkIdx > 0) {
      // Shatter challenge with nearby safe ledge
      const sh = makeShatter(cursorX, baseY, word, undefined, word === 'JOB', 0.42);
      platforms.push(sh);
      pickups.push(...makeCoinArc(cursorX + 20, baseY - 65, 3, 42, 22));
      cursorX += sh.w;
    } else if (roll < 0.42 && chunkIdx > 0) {
      const mv = makeMoving(
        cursorX,
        baseY,
        165,
        word,
        Math.random() > 0.5 ? 'x' : 'y',
        65,
        1.6 + Math.min(1.2, chunkIdx * 0.08)
      );
      platforms.push(mv);
      pickups.push(makeCoin(cursorX + 80, baseY - 70));
      cursorX += mv.w;
    } else if (roll < 0.54) {
      const b = makeBouncy(cursorX, Math.min(410, baseY + 45), 'CHAI BOOST', 145);
      platforms.push(b);
      pickups.push(...makeCoinArc(cursorX + 25, baseY - 110, 3, 42, 28));
      cursorX += b.w;
    } else {
      const wPlat = makeWord(cursorX, baseY, word);
      platforms.push(wPlat);

      // Coins or coffee
      if (i === 2 && chunkIdx % 2 === 1) {
        pickups.push(makeCoffee(cursorX + wPlat.w / 2, baseY - 40));
      } else {
        pickups.push(...makeCoinArc(cursorX + 25, baseY - 55, 3, 44, 20));
      }

      // Checkpoint every 3 chunks
      if (i === 0 && chunkIdx > 0 && chunkIdx % 3 === 0) {
        pickups.push(makeCheckpoint(cursorX + wPlat.w / 2, baseY));
      }

      // Add a hazard on wider platforms
      if (wPlat.w >= 175 && (chunkIdx > 0 || i >= 2)) {
        const hRoll = Math.random();
        if (hRoll < 0.22) {
          hazards.push(
            makeHazard('paper_leak', cursorX + wPlat.w / 2, baseY - 78, {
              vx: -(95 + chunkIdx * 4),
              patrolRange: Math.max(44, wPlat.w / 2 - 32),
              label: 'PAPER LEAK',
            })
          );
        } else if (hRoll < 0.36) {
          const isServer = Math.random() < 0.5;
          hazards.push(
            makeHazard(isServer ? 'server_crash' : 'fee_hike', cursorX + wPlat.w / 2, baseY - 48, {
              vx: 80 + chunkIdx * 4,
              patrolRange: Math.max(36, wPlat.w / 2 - 36),
              label: isServer ? 'SERVER DOWN' : 'FEE HIKE',
            })
          );
        } else if (hRoll < 0.58) {
          hazards.push(
            makeHazard('book_stack', cursorX + wPlat.w / 2, baseY - 48, {
              vx: 75 + chunkIdx * 4,
              patrolRange: Math.max(40, wPlat.w / 2 - 40),
              label: 'EXAM',
            })
          );
        } else if (hRoll < 0.78) {
          hazards.push(
            makeHazard('alarm_clock', cursorX + wPlat.w / 2, baseY - 42, {
              vx: -(85 + chunkIdx * 5),
              patrolRange: Math.max(40, wPlat.w / 2 - 40),
            })
          );
        } else {
          hazards.push(
            makeHazard('paper_plane', cursorX + wPlat.w + 90, baseY - 75, {
              vx: -(160 + Math.min(110, chunkIdx * 8)),
              patrolRange: 250,
            })
          );
        }
      }

      cursorX += wPlat.w;
    }
  }

  return { platforms, hazards, pickups, endX: cursorX };
}
