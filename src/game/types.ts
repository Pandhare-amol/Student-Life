export type GameScreenState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'VICTORY'
  | 'GAME_OVER';

export type GameMode = 'story' | 'endless';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type CharacterId = 'aarav' | 'meera' | 'rohan';

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  role: string;
  perk: string;
  moveSpeed: number;
  jumpForce: number;
  maxEnergy: number;
  coinMagnet: number;
}

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  aarav: {
    id: 'aarav',
    name: 'Aarav',
    role: 'The Hustler',
    perk: 'Balanced speed, double-jump & steady stamina',
    moveSpeed: 315,
    jumpForce: 620,
    maxEnergy: 100,
    coinMagnet: 48,
  },
  meera: {
    id: 'meera',
    name: 'Meera',
    role: 'The Scholar',
    perk: '+20% Energy & wider Knowledge Coin pull',
    moveSpeed: 300,
    jumpForce: 615,
    maxEnergy: 120,
    coinMagnet: 96,
  },
  rohan: {
    id: 'rohan',
    name: 'Rohan',
    role: 'The Sprinter',
    perk: '+12% Run speed & higher leap',
    moveSpeed: 355,
    jumpForce: 655,
    maxEnergy: 95,
    coinMagnet: 52,
  },
};

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  drainPerSec: number;
  damageMult: number;
  hazardSpeedMult: number;
  coyoteTime: number;
  scoreMult: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    drainPerSec: 0.45,
    damageMult: 0.7,
    hazardSpeedMult: 0.82,
    coyoteTime: 0.14,
    scoreMult: 1,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    drainPerSec: 0.85,
    damageMult: 1,
    hazardSpeedMult: 1,
    coyoteTime: 0.11,
    scoreMult: 1.25,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    drainPerSec: 1.35,
    damageMult: 1.35,
    hazardSpeedMult: 1.22,
    coyoteTime: 0.09,
    scoreMult: 1.6,
  },
};

export type PlatformKind =
  | 'brick'
  | 'word'
  | 'shatter'
  | 'moving'
  | 'bouncy'
  | 'goal';

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  label?: string;
  // Shatter state
  shatterDelay?: number; // seconds after stepped on / approached
  shatterTriggerOnApproach?: boolean; // like the JOB platform in video
  triggered?: boolean;
  triggerTimer?: number;
  broken?: boolean;
  respawnTimer?: number;
  // Moving state
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  originX: number;
  originY: number;
  vx?: number;
  vy?: number;
  crackLevel?: number; // 0 = intact, 1..2 = cracking, 3 = about to shatter
  unpredictableBreak?: boolean; // can break unexpectedly on approach or timer
  mirage?: boolean; // flips or springs back when stepped on
  flipLabel?: string; // replacement label when triggered/flipped
  flipped?: boolean;
  bounceTimer?: number; // spring compression animation timer
}

export type HazardKind =
  | 'paper_plane'
  | 'book_stack'
  | 'alarm_clock'
  | 'clock_trap'
  | 'rocket'
  | 'distraction'
  | 'rejection_stamp'
  | 'deadline_blade'
  | 'falling_grade'
  | 'pencil'
  | 'shockwave'
  | 'paper_leak'
  | 'server_crash'
  | 'fee_hike';

export interface Hazard {
  id: string;
  kind: HazardKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  originX: number;
  originY: number;
  patrolRange?: number;
  label?: string;
  phase: number;
  damage: number;
  active: boolean;
  stompable?: boolean;
  telegraphTimer?: number;
  lethal?: boolean;
  homing?: boolean;
  angle?: number;
  splitDone?: boolean;
}

export type PickupKind = 'coin' | 'coffee' | 'checkpoint' | 'boss_page';

export interface Pickup {
  id: string;
  kind: PickupKind;
  x: number;
  y: number;
  r: number;
  collected: boolean;
  bobPhase: number;
  label?: string;
}

export type Expression =
  | 'normal'
  | 'confused'
  | 'nervous'
  | 'panicked'
  | 'determined'
  | 'celebrating'
  | 'exhausted'
  | 'surprised'
  | 'scared'
  | 'happy'
  | 'hurt';

export interface AfterimageGhost {
  x: number;
  y: number;
  facing: 1 | -1;
  squashX: number;
  squashY: number;
  alpha: number;
}

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsLeft: number;
  maxJumps: number;
  dashTimer: number;
  dashCooldown: number;
  invulnTimer: number;
  energy: number;
  maxEnergy: number;
  squashX: number;
  squashY: number;
  runCycle: number;
  expression: Expression;
  expressionTimer: number;
  speechText: string;
  speechTimer: number;
  isTalking?: boolean;
  shrugTimer?: number;
  grabbedTimer?: number;
  comboCount?: number;
  comboTimer?: number;
  gliding?: boolean;
  shieldActive?: boolean;
  checkpointX: number;
  checkpointY: number;
  hasCheckpointSaved?: boolean;
  idleTimer?: number;
  landTimer?: number;
  hurtTimer?: number;
  lookDir?: -1 | 0 | 1;
  wallSliding?: -1 | 0 | 1;
  fastFalling?: boolean;
  afterimages?: AfterimageGhost[];
}

export interface FateHand {
  active: boolean;
  x: number; // world or screen-relative
  y: number;
  targetX: number;
  targetY: number;
  pose:
    | 'point_go'
    | 'fist'
    | 'snap'
    | 'slam'
    | 'grab'
    | 'thumbs_up'
    | 'middle_joke'
    | 'point_player'
    | 'point_down'
    | 'zigzag_happy';
  bannerText: string;
  timer: number;
  slamState: 'idle' | 'telegraph' | 'dropping' | 'impact' | 'rising';
  slamTimer: number;
  screenLocked: boolean;
  aiCooldown?: number;
  aiState?: 'intro' | 'patrol' | 'reacting' | 'retreat';
  idleWatchTimer?: number;
}

export interface BossState {
  active: boolean;
  defeated: boolean;
  name: string;
  subtitle: string;
  arenaX: number;
  arenaWidth: number;
  hp: number;
  maxHp: number;
  timer: number;
  attackCooldown: number;
  phase: number;
  pagesCollected: number;
  pagesRequired: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dust' | 'spark' | 'brick' | 'confetti' | 'sweat' | 'text';
  text?: string;
  rot: number;
  vrot: number;
}

export interface LevelBlueprint {
  index: number; // 1..10000
  slug: string;
  title: string;
  subtitle: string;
  theme: 'school' | 'college' | 'exams' | 'career' | 'success';
  length: number;
  startX: number;
  startY: number;
  platforms: Platform[];
  hazards: Hazard[];
  pickups: Pickup[];
  boss?: Omit<BossState, 'active' | 'defeated' | 'timer' | 'attackCooldown' | 'phase' | 'pagesCollected'>;
  introSpeech: string;
}

export interface HudSnapshot {
  screen: GameScreenState;
  mode: GameMode;
  difficulty: Difficulty;
  character: CharacterId;
  levelIndex: number;
  levelTitle: string;
  levelSubtitle: string;
  energy: number;
  maxEnergy: number;
  score: number;
  coins: number;
  progressPct: number;
  distanceMeters: number;
  attemptsCount: number;
  bossActive: boolean;
  bossName: string;
  bossSubtitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossPages: number;
  bossPagesRequired: number;
  dashReadyPct: number;
  deathReason: string;
  muted: boolean;
  hasSavedCheckpoint?: boolean;
  comboCount?: number;
  equippedGadget?: GadgetId | null;
  gadgetCharges?: number;
  checkpointPct?: number;
  theme?: 'school' | 'college' | 'exams' | 'career' | 'success';
}

export type GadgetId = 'chai_thermos' | 'deadline_shield' | 'note_umbrella';

export interface GadgetConfig {
  id: GadgetId;
  name: string;
  cost: number;
  description: string;
}

export const GADGETS: Record<GadgetId, GadgetConfig> = {
  chai_thermos: {
    id: 'chai_thermos',
    name: 'Chai Thermos',
    cost: 25,
    description: 'Auto-revives you once per run at 40% Energy when burned out',
  },
  deadline_shield: {
    id: 'deadline_shield',
    name: 'Deadline Shield',
    cost: 40,
    description: 'Absorbs 1 lethal rocket, clock, or stress hit per run',
  },
  note_umbrella: {
    id: 'note_umbrella',
    name: 'Note Umbrella',
    cost: 30,
    description: 'Hold Jump in midair to glide slowly across wide traps',
  },
};

export interface LeaderboardEntry {
  id: string;
  mode: GameMode;
  difficulty: Difficulty;
  character: CharacterId;
  levelReached: number;
  score: number;
  distance: number;
  date: string;
  victory: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  dashJustPressed: boolean;
}
