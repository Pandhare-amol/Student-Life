import { sound } from './audio';
import { generateLevel } from './proceduralLevels';
import { generateEndlessChunk } from './levels';
import { renderGame } from './renderer';
import { loadProgress, recordLeaderboardRun, saveProgress, unlockAchievement } from './storage';
import {
  BossState,
  CHARACTERS,
  CharacterId,
  DIFFICULTIES,
  Difficulty,
  FateHand,
  GameMode,
  GameScreenState,
  Hazard,
  HudSnapshot,
  InputState,
  Particle,
  Pickup,
  Platform,
  Player,
} from './types';

const GRAVITY = 1580;
const FALL_DEATH_Y = 660;
const MAX_PARTICLES = 120;

export class StudentLifeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;

  private width = 960;
  private height = 540;
  private viewScale = 1;
  private viewWidth = 960;
  private viewHeight = 540;
  private dpr = 1;

  // Game configuration
  private screen: GameScreenState = 'TITLE_MENU';
  private mode: GameMode = 'story';
  private difficulty: Difficulty = 'medium';
  private character: CharacterId = 'aarav';
  private levelIndex = 1;
  private levelTitle = 'Level 1 · School Life';
  private levelSubtitle = 'Homework, Morning Bells & The Pop Quiz';
  private theme: 'school' | 'college' | 'exams' | 'career' | 'success' = 'school';
  private levelLength = 3600;

  // World entities
  private player!: Player;
  private platforms: Platform[] = [];
  private hazards: Hazard[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private fateHand!: FateHand;
  private boss!: BossState;

  // Endless mode state
  private endlessChunkIndex = 0;
  private endlessTailX = 0;

  // Camera & feel
  private camX = 0;
  private camY = 0;
  private camZoom = 1;
  private zoomTimer = 0;
  private shakeMag = 0;
  private hitstopTimer = 0;

  // Scoring & stats
  private score = 0;
  private coins = 0;
  private maxReachedX = 0;
  private attemptsCount = 1;
  private deathReason = '';
  private sweatTimer = 0;
  private talkBlipTimer = 0;
  private lastLandedPlatformId = '';
  private equippedGadget: import('./types').GadgetId | null = null;
  private gadgetCharges = 0;
  private bonusShieldCharges = 0;
  private failingActive = false;
  private failTimer = 0;
  private pendingDeathReason = '';
  private gameOverTimer = 0;

  // Input state
  private input: InputState = {
    left: false,
    right: false,
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
    dashJustPressed: false,
  };

  private onHudUpdate: (hud: HudSnapshot) => void;
  private hudSyncTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (hud: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    // Preallocate particle pool
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        life: 0,
        maxLife: 1,
        color: '#141414',
        kind: 'dust',
        rot: 0,
        vrot: 0,
      });
    }

    this.resize();
    this.setupTitleDemo();
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    sound.stopMusic();
    sound.stopLaugh();
  }

  public resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
    this.height = Math.max(320, Math.floor(rect?.height ?? window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewScale = Math.max(0.48, Math.min(1.55, Math.min(this.width / 740, this.height / 540)));
    this.viewWidth = this.width / this.viewScale;
    this.viewHeight = this.height / this.viewScale;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public setConfig(opts: {
    mode?: GameMode;
    difficulty?: Difficulty;
    character?: CharacterId;
  }) {
    const prevChar = this.character;
    if (opts.mode) this.mode = opts.mode;
    if (opts.difficulty) this.difficulty = opts.difficulty;
    if (opts.character) this.character = opts.character;
    if (this.screen === 'TITLE_MENU') {
      const charCfg = CHARACTERS[this.character];
      this.player.maxEnergy = charCfg.maxEnergy;
      this.player.energy = charCfg.maxEnergy;
      if (opts.character && opts.character !== prevChar) {
        const previewLines: Record<CharacterId, string> = {
          aarav: 'Ready to hustle!',
          meera: 'Notes packed!',
          rohan: "Let's sprint!",
        };
        this.player.squashX = 0.84;
        this.player.squashY = 1.18;
        this.player.expression = 'happy';
        this.player.expressionTimer = 1.6;
        this.player.speechText = previewLines[opts.character];
        this.player.speechTimer = 1.8;
        this.player.isTalking = true;
        this.spawnBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h, 'spark', 6, '#00e5ff');
      }
    }
    this.emitHud();
  }

  public setTouchInput(key: 'left' | 'right' | 'down' | 'jump' | 'dash', pressed: boolean) {
    if (key === 'left') this.input.left = pressed;
    if (key === 'right') this.input.right = pressed;
    if (key === 'down') this.input.down = pressed;
    if (key === 'jump') {
      if (pressed && !this.input.jumpHeld) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = pressed;
    }
    if (key === 'dash' && pressed) {
      this.input.dashJustPressed = true;
    }
  }

  public handleKey(code: string, pressed: boolean) {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.input.left = pressed;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      this.input.right = pressed;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.input.down = pressed;
    }
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      if (pressed && !this.input.jumpHeld) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = pressed;
    }
    if ((code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') && pressed) {
      this.input.dashJustPressed = true;
    }
  }

  public clearInputs() {
    this.input.left = false;
    this.input.right = false;
    this.input.down = false;
    this.input.jumpHeld = false;
    this.input.jumpJustPressed = false;
    this.input.dashJustPressed = false;
  }

  public setupTitleDemo() {
    this.screen = 'TITLE_MENU';
    this.failingActive = false;
    this.failTimer = 0;
    this.gameOverTimer = 0;
    sound.stopMusic();
    sound.stopLaugh();
    const bp = generateLevel(1);
    this.theme = 'school';
    this.platforms = bp.platforms.slice(0, 4);
    this.hazards = [];
    this.pickups = bp.pickups.slice(0, 6);
    this.clearParticles();

    const charCfg = CHARACTERS[this.character];
    this.player = this.createPlayer(135, 345, charCfg.maxEnergy);
    this.player.expression = 'confused';
    this.player.speechText = '??';
    this.player.speechTimer = 999;

    this.fateHand = {
      active: true,
      x: 0.62,
      y: 120,
      targetX: 0.62,
      targetY: 120,
      pose: 'point_go',
      bannerText: 'PROVE IT!',
      timer: 999,
      slamState: 'idle',
      slamTimer: 0,
      screenLocked: true,
    };

    this.boss = {
      active: false,
      defeated: false,
      name: '',
      subtitle: '',
      arenaX: 99999,
      arenaWidth: 0,
      hp: 0,
      maxHp: 0,
      timer: 0,
      attackCooldown: 0,
      phase: 0,
      pagesCollected: 0,
      pagesRequired: 0,
    };

    this.camX = 0;
    this.camY = Math.max(-140, 345 - this.viewHeight * 0.62);
    this.emitHud();
  }

  private saveActiveRun(clear = false) {
    if (this.mode !== 'story') return;
    if (clear) {
      saveProgress({ activeRun: null });
      return;
    }
    if (!this.player) return;
    saveProgress({
      lastSelectedLevel: this.levelIndex,
      activeRun: {
        levelIndex: this.levelIndex,
        checkpointX: this.player.checkpointX,
        checkpointY: this.player.checkpointY,
        hasCheckpoint: Boolean(this.player.hasCheckpointSaved),
        energy: Math.round(this.player.energy),
        score: Math.round(this.score),
        coins: this.coins,
        attemptsCount: this.attemptsCount,
      },
    });
  }

  public startNewGame(
    startLevel = 1,
    options?: { resumeSaved?: boolean; bonusShield?: boolean; preserveAttempts?: boolean }
  ) {
    sound.unlock();
    sound.stopLaugh();
    const clampedLevel = Math.max(1, Math.min(10000, startLevel));
    const saved = loadProgress();
    const savedRun =
      options?.resumeSaved &&
      this.mode === 'story' &&
      saved.activeRun &&
      saved.activeRun.levelIndex === clampedLevel
        ? saved.activeRun
        : null;

    if (savedRun) {
      this.score = savedRun.score;
      this.coins = savedRun.coins;
      this.attemptsCount = savedRun.attemptsCount;
    } else {
      if (!options?.preserveAttempts) {
        this.score = 0;
        this.coins = 0;
        this.attemptsCount = 1;
      } else {
        this.score = 0;
        this.coins = 0;
      }
    }
    this.deathReason = '';
    this.clearInputs();

    if (this.mode === 'story') {
      saveProgress({ lastSelectedLevel: clampedLevel });
      this.loadStoryLevel(clampedLevel, !savedRun, {
        savedRun,
        bonusShield: options?.bonusShield,
      });
    } else {
      this.loadEndlessMode();
    }
    sound.startMusic();
  }

  public retryCurrentStage(options?: { bonusShield?: boolean }) {
    if (this.mode !== 'story') {
      this.startNewGame(1, { bonusShield: options?.bonusShield });
      return;
    }
    this.attemptsCount += 1;
    this.startNewGame(this.levelIndex, {
      preserveAttempts: true,
      bonusShield: options?.bonusShield,
    });
  }

  public skipStuckLevel() {
    if (this.mode !== 'story') return;
    sound.unlock();
    sound.stopLaugh();
    sound.stopMusic();

    const progress = loadProgress();
    const nextUnlock = Math.min(10000, this.levelIndex + 1);
    saveProgress({
      highestUnlockedLevel: Math.max(progress.highestUnlockedLevel, nextUnlock),
      lastSelectedLevel: nextUnlock,
      activeRun: null,
    });

    if (this.levelIndex >= 10000) {
      this.screen = 'VICTORY';
      this.emitHud();
      return;
    }

    this.score = 0;
    this.coins = 0;
    this.attemptsCount = 1;
    this.deathReason = '';
    this.clearInputs();
    this.loadStoryLevel(nextUnlock, true);
    sound.playCheckpoint();
    sound.startMusic();
  }

  public loadNextStoryLevel() {
    if (this.levelIndex >= 10000) {
      this.screen = 'VICTORY';
      this.emitHud();
      return;
    }
    sound.unlock();
    sound.stopLaugh();
    this.attemptsCount = 1;
    this.loadStoryLevel(this.levelIndex + 1, false);
    sound.startMusic();
  }

  public togglePause() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.clearInputs();
      sound.stopMusic();
      this.saveActiveRun();
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      sound.unlock();
      this.screen = 'PLAYING';
      sound.startMusic();
      this.emitHud();
    }
  }

  public pauseIfPlaying() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.clearInputs();
      sound.stopMusic();
      this.saveActiveRun();
      this.emitHud();
    }
  }

  public respawnAtSavedCheckpoint(bonusShield = false) {
    if (!this.player || !this.player.hasCheckpointSaved) {
      this.retryCurrentStage({ bonusShield });
      return;
    }
    sound.unlock();
    sound.stopLaugh();
    this.failingActive = false;
    this.failTimer = 0;
    this.gameOverTimer = 0;
    this.attemptsCount += 1;
    this.deathReason = '';
    this.clearInputs();

    const p = this.player;
    p.x = p.checkpointX;
    p.y = p.checkpointY - p.h - 10;
    p.vx = 0;
    p.vy = 0;
    p.energy = bonusShield ? p.maxEnergy : Math.max(70, Math.round(p.maxEnergy * 0.85));
    p.invulnTimer = 2.2;
    this.bonusShieldCharges = bonusShield ? 1 : 0;
    p.shieldActive =
      this.bonusShieldCharges > 0 ||
      (this.equippedGadget === 'deadline_shield' && this.gadgetCharges > 0);
    p.expression = 'determined';
    p.expressionTimer = 1.8;
    p.speechText = bonusShield
      ? 'SHIELD READY!'
      : `${this.attemptsCount}${this.attemptsOrdinal(this.attemptsCount)} Attempt!`;
    p.speechTimer = 2.0;
    p.isTalking = true;

    // Reset broken platforms & active projectiles near checkpoint
    for (const plat of this.platforms) {
      if (plat.kind === 'shatter') {
        plat.broken = false;
        plat.triggered = false;
        plat.crackLevel = plat.shatterTriggerOnApproach ? 1 : 0;
      }
    }
    this.hazards = this.hazards.filter(
      (h) =>
        h.kind !== 'falling_grade' &&
        h.kind !== 'pencil' &&
        h.kind !== 'shockwave' &&
        (h.kind !== 'rocket' || Math.abs(h.x - p.x) > 360)
    );

    this.fateHand.active = true;
    this.fateHand.screenLocked = true;
    this.fateHand.x = 0.65;
    this.fateHand.y = 110;
    this.fateHand.targetY = 110;
    this.fateHand.pose = 'point_go';
    this.fateHand.bannerText = 'TRY AGAIN!';
    this.fateHand.timer = 1.8;
    this.fateHand.aiState = 'intro';
    this.fateHand.aiCooldown = 5.0;

    this.saveActiveRun();
    this.screen = 'PLAYING';
    sound.startMusic();
    sound.playHandSnap();
    this.emitHud();
  }

  public returnToTitle() {
    if (
      this.mode === 'story' &&
      (this.screen === 'PLAYING' || this.screen === 'PAUSED' || this.screen === 'GAME_OVER')
    ) {
      this.saveActiveRun();
    }
    this.setupTitleDemo();
  }

  private createPlayer(x: number, y: number, maxEnergy: number): Player {
    const h = 90;
    return {
      x,
      y: y - (h - 74),
      w: 38,
      h,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsLeft: 2,
      maxJumps: 2,
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0,
      energy: maxEnergy,
      maxEnergy,
      squashX: 1,
      squashY: 1,
      runCycle: 0,
      expression: 'normal',
      expressionTimer: 0,
      speechText: '',
      speechTimer: 0,
      isTalking: false,
      shrugTimer: 0,
      grabbedTimer: 0,
      comboCount: 0,
      comboTimer: 0,
      gliding: false,
      shieldActive: false,
      checkpointX: x,
      checkpointY: y,
      hasCheckpointSaved: false,
      idleTimer: 0,
      landTimer: 0,
      hurtTimer: 0,
      lookDir: 0,
      wallSliding: 0,
      fastFalling: false,
      afterimages: [],
    };
  }

  private applyEquippedGadget(bonusShield = false) {
    const saved = loadProgress();
    this.equippedGadget = saved.equippedGadget ?? null;
    this.bonusShieldCharges = bonusShield ? 1 : 0;
    if (this.equippedGadget === 'chai_thermos' || this.equippedGadget === 'deadline_shield') {
      this.gadgetCharges = 1;
    } else if (this.equippedGadget === 'note_umbrella') {
      this.gadgetCharges = 99;
    } else {
      this.gadgetCharges = 0;
    }
    this.player.shieldActive =
      this.bonusShieldCharges > 0 ||
      (this.equippedGadget === 'deadline_shield' && this.gadgetCharges > 0);
  }

  private loadStoryLevel(
    levelNum: number,
    resetScore: boolean,
    opts?: {
      savedRun?: import('./storage').ActiveRunState | null;
      bonusShield?: boolean;
    }
  ) {
    this.failingActive = false;
    this.failTimer = 0;
    this.gameOverTimer = 0;
    const bp = generateLevel(levelNum);
    this.levelIndex = bp.index;
    this.levelTitle = bp.title;
    this.levelSubtitle = bp.subtitle;
    this.theme = bp.theme;
    this.levelLength = bp.length;
    this.platforms = bp.platforms;
    this.hazards = bp.hazards;
    this.pickups = bp.pickups;
    this.clearParticles();
    this.lastLandedPlatformId = '';

    if (resetScore && !opts?.savedRun) {
      this.score = 0;
      this.coins = 0;
    }

    const charCfg = CHARACTERS[this.character];
    const savedRun = opts?.savedRun;
    const spawnX = savedRun?.hasCheckpoint ? savedRun.checkpointX : bp.startX;
    const spawnY = savedRun?.hasCheckpoint ? savedRun.checkpointY : bp.startY;
    this.player = this.createPlayer(spawnX, spawnY, charCfg.maxEnergy);
    if (savedRun?.hasCheckpoint) {
      this.player.y = savedRun.checkpointY - this.player.h - 10;
      this.player.checkpointX = savedRun.checkpointX;
      this.player.checkpointY = savedRun.checkpointY;
      this.player.hasCheckpointSaved = true;
      this.player.energy = Math.max(70, Math.min(charCfg.maxEnergy, savedRun.energy));
      this.player.invulnTimer = 2.0;
      for (const pk of this.pickups) {
        if (pk.kind === 'checkpoint' && pk.x <= savedRun.checkpointX + 40) {
          pk.collected = true;
        }
      }
    }
    this.applyEquippedGadget(opts?.bonusShield);
    this.player.speechText = opts?.bonusShield
      ? 'SHIELD ACTIVE!'
      : savedRun?.hasCheckpoint
      ? 'BACK AT CHECKPOINT!'
      : bp.introSpeech;
    this.player.speechTimer = 2.6;
    this.player.isTalking = true;
    this.player.shrugTimer = savedRun?.hasCheckpoint ? 0 : 2.1;
    this.player.expression = opts?.bonusShield
      ? 'determined'
      : levelNum === 3
      ? 'determined'
      : 'confused';
    this.player.expressionTimer = 2.2;

    this.maxReachedX = Math.max(bp.startX, spawnX);
    this.camX = Math.max(0, spawnX - this.viewWidth * 0.34);
    this.camY = Math.max(-40, 260 - this.viewHeight * 0.55);
    this.camZoom = 1;
    this.zoomTimer = 0;

    this.fateHand = {
      active: true,
      x: 0.52,
      y: 110,
      targetX: 0.52,
      targetY: 110,
      pose: 'point_go',
      bannerText: 'FOLLOW RULES!',
      timer: 2.3,
      slamState: 'idle',
      slamTimer: 0,
      screenLocked: true,
      aiCooldown: 5.0,
      aiState: 'intro',
      idleWatchTimer: 0,
    };

    if (bp.boss) {
      this.boss = {
        active: false,
        defeated: false,
        name: bp.boss.name,
        subtitle: bp.boss.subtitle,
        arenaX: bp.boss.arenaX,
        arenaWidth: bp.boss.arenaWidth,
        hp: bp.boss.hp,
        maxHp: bp.boss.maxHp,
        timer: 0,
        attackCooldown: 1.4,
        phase: 0,
        pagesCollected: 0,
        pagesRequired: bp.boss.pagesRequired,
      };
    } else {
      this.boss = {
        active: false,
        defeated: true,
        name: '',
        subtitle: '',
        arenaX: 999999,
        arenaWidth: 0,
        hp: 0,
        maxHp: 0,
        timer: 0,
        attackCooldown: 0,
        phase: 0,
        pagesCollected: 0,
        pagesRequired: 0,
      };
    }

    this.saveActiveRun();
    this.screen = 'PLAYING';
    sound.playHandSnap();
    this.emitHud();
  }

  private loadEndlessMode() {
    this.failingActive = false;
    this.failTimer = 0;
    this.gameOverTimer = 0;
    this.levelIndex = 1;
    this.levelTitle = 'Endless Survival';
    this.levelSubtitle = 'Outrun Deadlines, Shattered Jobs & Exam Attempts';
    this.theme = 'exams';
    this.levelLength = 999999;

    this.platforms = [
      {
        id: 'endless_start',
        x: 60,
        y: 415,
        w: 260,
        h: 110,
        kind: 'word',
        label: 'STUDENT LIFE',
        originX: 60,
        originY: 415,
      },
    ];
    this.hazards = [];
    this.pickups = [];
    this.clearParticles();

    this.endlessChunkIndex = 0;
    this.endlessTailX = 320;
    for (let i = 0; i < 4; i++) {
      this.appendEndlessChunk();
    }

    const charCfg = CHARACTERS[this.character];
    this.player = this.createPlayer(140, 340, charCfg.maxEnergy);
    this.applyEquippedGadget();
    this.lastLandedPlatformId = '';
    this.player.speechText = 'Keep moving forward!';
    this.player.speechTimer = 2.4;

    this.maxReachedX = 140;
    this.camX = 0;
    this.camY = 0;
    this.camZoom = 1;
    this.zoomTimer = 0;

    this.fateHand = {
      active: true,
      x: 0.52,
      y: 110,
      targetX: 0.52,
      targetY: 110,
      pose: 'point_go',
      bannerText: 'SURVIVE!',
      timer: 2.3,
      slamState: 'idle',
      slamTimer: 0,
      screenLocked: true,
    };

    this.boss = {
      active: false,
      defeated: true,
      name: '',
      subtitle: '',
      arenaX: 9999999,
      arenaWidth: 0,
      hp: 0,
      maxHp: 0,
      timer: 0,
      attackCooldown: 0,
      phase: 0,
      pagesCollected: 0,
      pagesRequired: 0,
    };

    this.screen = 'PLAYING';
    sound.playHandSnap();
    this.emitHud();
  }

  private appendEndlessChunk() {
    const chunk = generateEndlessChunk(this.endlessChunkIndex, this.endlessTailX);
    this.platforms.push(...chunk.platforms);
    this.hazards.push(...chunk.hazards);
    this.pickups.push(...chunk.pickups);
    this.endlessTailX = chunk.endX;
    this.endlessChunkIndex += 1;

    // Cycle background theme every 3 chunks
    const themes: Array<'school' | 'college' | 'exams' | 'career' | 'success'> = [
      'school',
      'college',
      'exams',
      'career',
      'success',
    ];
    this.theme = themes[Math.floor(this.endlessChunkIndex / 3) % themes.length];
    this.levelIndex = Math.floor(this.endlessChunkIndex / 2) + 1;
  }

  private clearParticles() {
    for (const p of this.particles) {
      p.active = false;
    }
  }

  private spawnParticle(opts: Partial<Particle> & { x: number; y: number }) {
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.x = opts.x;
        p.y = opts.y;
        p.vx = opts.vx ?? (Math.random() - 0.5) * 140;
        p.vy = opts.vy ?? -Math.random() * 140;
        p.size = opts.size ?? 5;
        p.life = opts.life ?? 0.5;
        p.maxLife = opts.life ?? 0.5;
        p.color = opts.color ?? '#141414';
        p.kind = opts.kind ?? 'dust';
        p.text = opts.text;
        p.rot = opts.rot ?? 0;
        p.vrot = opts.vrot ?? (Math.random() - 0.5) * 8;
        return;
      }
    }
  }

  private spawnBurst(x: number, y: number, kind: Particle['kind'], count: number, color = '#141414') {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: kind === 'brick' ? 7 + Math.random() * 6 : 3 + Math.random() * 4,
        life: 0.45 + Math.random() * 0.35,
        color,
        kind,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color = '#141414') {
    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: -55,
      life: 0.85,
      color,
      kind: 'text',
      text,
      rot: 0,
      vrot: 0,
    });
  }

  private update(dt: number) {
    this.elapsedTime += dt;

    if (this.screen === 'TITLE_MENU') {
      // Natural idle breathing, squash recovery & looking left/right on title screen
      this.player.y = 415 - this.player.h;
      this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 10);
      this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 10);
      if (this.player.expressionTimer > 0) {
        this.player.expressionTimer -= dt;
        if (this.player.expressionTimer <= 0) {
          this.player.expression = 'confused';
        }
      }
      if (this.player.speechTimer > 0 && this.player.speechTimer < 100) {
        this.player.speechTimer -= dt;
        if (this.player.speechTimer <= 0) {
          this.player.speechText = '??';
          this.player.speechTimer = 999;
          this.player.isTalking = false;
        }
      }
      const glanceWave = Math.sin(this.elapsedTime * 1.15);
      this.player.lookDir = glanceWave > 0.65 ? 1 : glanceWave < -0.65 ? -1 : 0;
      this.fateHand.x = 0.72 + Math.sin(this.elapsedTime * 1.4) * 0.032;
      this.fateHand.y = 115 + Math.sin(this.elapsedTime * 2.8) * 9 + Math.cos(this.elapsedTime * 1.4) * 5;
      this.updateParticles(dt);
      return;
    }

    if (this.screen === 'GAME_OVER') {
      this.gameOverTimer += dt;
      this.updateParticles(dt);
      return;
    }

    if (this.screen !== 'PLAYING') {
      this.updateParticles(dt);
      return;
    }

    // Happy zig-zag FateHand fail taunt while student falls down normally
    if (this.failingActive) {
      this.failTimer -= dt;
      const p = this.player;
      p.vy = Math.min(780, p.vy + GRAVITY * 0.72 * dt);
      p.y += p.vy * dt;
      p.x += p.vx * dt;
      p.expression = 'panicked';
      p.isTalking = true;

      const h = this.fateHand;
      h.active = true;
      h.screenLocked = true;
      h.pose = 'zigzag_happy';
      const zt = this.elapsedTime;
      h.x = 0.60 + Math.sin(zt * 5.6) * 0.12 + Math.sin(zt * 2.8) * 0.04;
      h.y = 195 + Math.sin(zt * 11.2) * 24 - Math.abs(Math.cos(zt * 5.6)) * 14;

      this.camZoom += (1.06 - this.camZoom) * Math.min(1, dt * 6);
      this.updateParticles(dt);

      if (this.failTimer <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    // Hitstop freeze on dramatic impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
      return;
    }

    this.shakeMag = Math.max(0, this.shakeMag - dt * 36);

    this.updatePlatforms(dt);
    this.updatePlayer(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.updateBossAndFateHand(dt);
    this.updateParticles(dt);

    // Endless chunk streaming & cleanup
    if (this.mode === 'endless') {
      if (this.player.x > this.endlessTailX - 1300) {
        this.appendEndlessChunk();
      }
      if (this.platforms.length > 60) {
        const cutoff = this.camX - 700;
        this.platforms = this.platforms.filter((p) => p.x + p.w > cutoff);
        this.hazards = this.hazards.filter((h) => h.x + h.w > cutoff);
        this.pickups = this.pickups.filter((pk) => pk.x > cutoff);
      }
    }

    // Camera follow in virtual world space with gentle directional look-ahead
    const lookAhead = this.boss.active ? 0 : this.player.facing * 48;
    const targetCamX = Math.max(0, this.player.x + lookAhead - this.viewWidth * 0.34);
    const maxCamX = this.mode === 'story' ? Math.max(0, this.levelLength - this.viewWidth + 120) : Infinity;
    this.camX += (Math.min(maxCamX, targetCamX) - this.camX) * Math.min(1, dt * 6.5);

    const targetCamY = Math.min(40, Math.max(-200, this.player.y - this.viewHeight * 0.56));
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 6);

    // Dramatic camera zoom recovery
    if (this.zoomTimer > 0) {
      this.zoomTimer -= dt;
      this.camZoom += (1.1 - this.camZoom) * Math.min(1, dt * 8);
    } else {
      this.camZoom += (1.0 - this.camZoom) * Math.min(1, dt * 6);
    }

    // Throttled HUD emission
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }

    // Clear edge-triggered inputs at end of frame
    this.input.jumpJustPressed = false;
    this.input.dashJustPressed = false;
  }

  private updatePlatforms(dt: number) {
    for (const p of this.platforms) {
      if (p.bounceTimer && p.bounceTimer > 0) {
        p.bounceTimer = Math.max(0, p.bounceTimer - dt);
      }
      if (p.kind === 'moving') {
        const phase = (p.movePhase ?? 0) + this.elapsedTime * (p.moveSpeed ?? 1.5);
        const range = p.moveRange ?? 60;
        const prevX = p.x;
        const prevY = p.y;
        if (p.moveAxis === 'x') {
          p.x = p.originX + Math.sin(phase) * range;
        } else {
          p.y = p.originY + Math.sin(phase) * range;
        }
        p.vx = (p.x - prevX) / Math.max(dt, 0.001);
        p.vy = (p.y - prevY) / Math.max(dt, 0.001);
      }

      if (p.kind === 'shatter' || p.unpredictableBreak) {
        // Approach trigger right BEFORE the player arrives (like the JOB platform in the video!)
        if (
          p.shatterTriggerOnApproach &&
          !p.triggered &&
          !p.broken &&
          this.player.x + this.player.w > p.x - 85 &&
          this.player.x < p.x + p.w + 20 &&
          Math.abs(this.player.y + this.player.h - p.y) < 175
        ) {
          p.triggered = true;
          p.crackLevel = 2;
          p.triggerTimer = p.shatterDelay ?? 0.1;
        }

        // Unpredictable mid-step crack on marked platforms when player approaches
        if (
          p.kind === 'word' &&
          p.unpredictableBreak &&
          !p.triggered &&
          !p.broken &&
          this.player.x + this.player.w > p.x - 40 &&
          this.player.x < p.x + p.w &&
          Math.abs(this.player.y + this.player.h - p.y) < 40 &&
          Math.sin(this.elapsedTime * 3.1 + p.originX) > 0.72
        ) {
          p.triggered = true;
          p.crackLevel = 2;
          p.triggerTimer = 0.75;
          sound.playHandSnap();
          this.spawnFloatingText(p.x + p.w / 2, p.y - 18, 'CRACK!', '#ef4444');
        }

        if (p.triggered && !p.broken) {
          p.triggerTimer = (p.triggerTimer ?? 0) - dt;
          if ((p.triggerTimer ?? 0) < 0.18) {
            p.crackLevel = 3;
          }
          if ((p.triggerTimer ?? 0) <= 0) {
            p.broken = true;
            p.triggered = false;
            p.crackLevel = 0;
            p.respawnTimer = 3.8;
            sound.playShatter();
            sound.playPanic();
            this.hitstopTimer = 0.045;
            this.shakeMag = 10;
            this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'brick', 18, '#777777');

            const isIconicTrap =
              p.label === 'JOB' ||
              p.label === 'SHORTCUT' ||
              p.label === 'OFFER?' ||
              p.label === '1ST ATTEMPT' ||
              p.label === 'UNPAID INTERN' ||
              p.label === 'RETEST';
            if (isIconicTrap) {
              this.zoomTimer = 0.55;
              sound.playRecordScratch();
              this.player.speechText = p.label === 'JOB' ? 'JOB?! NOOO!' : `${p.label}?!`;
              this.player.speechTimer = 2.2;
              this.player.isTalking = true;
              this.player.expression = 'surprised';
              this.player.expressionTimer = 1.9;
              this.player.idleTimer = 0;
              this.fateHand.active = true;
              this.fateHand.screenLocked = true;
              this.fateHand.aiState = 'reacting';
              this.fateHand.x = 0.7;
              this.fateHand.y = 108;
              this.fateHand.targetY = 108;
              this.fateHand.pose = p.label === 'JOB' ? 'middle_joke' : 'point_player';
              this.fateHand.bannerText = p.label === 'JOB' ? 'TRY AGAIN!' : 'HAHA!';
              this.fateHand.timer = 2.1;
            }
          }
        } else if (p.broken && p.respawnTimer !== undefined) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            p.broken = false;
            p.crackLevel = p.shatterTriggerOnApproach ? 1 : 0;
          }
        }
      }
    }
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    const charCfg = CHARACTERS[this.character];
    const diffCfg = DIFFICULTIES[this.difficulty];

    // Passive energy survival drain (slowed down 40% during Focus Streak Flow State)
    const comboFlow = (p.comboCount ?? 0) >= 3 ? 0.6 : 1;
    p.energy -= diffCfg.drainPerSec * comboFlow * dt;
    if (p.energy <= 0) {
      if (this.equippedGadget === 'chai_thermos' && this.gadgetCharges > 0) {
        this.gadgetCharges = 0;
        p.energy = Math.round(p.maxEnergy * 0.4);
        p.invulnTimer = 2.0;
        p.expression = 'determined';
        p.expressionTimer = 1.6;
        p.speechText = 'CHAI REVIVE!';
        p.speechTimer = 1.6;
        sound.playCoffee();
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'spark', 14, '#00e5ff');
        this.spawnFloatingText(p.x + p.w / 2, p.y - 24, 'THERMOS REVIVE!', '#0891b2');
      } else {
        p.energy = 0;
        this.triggerGameOver('Exhausted! Student energy hit 0%.');
        return;
      }
    }

    // Combo decay timer
    if (p.comboTimer && p.comboTimer > 0) {
      p.comboTimer -= dt;
      if (p.comboTimer <= 0) {
        p.comboCount = 0;
      }
    }

    // Grabbed by The Hand (suspends player physics briefly before gentle drop!)
    if (p.grabbedTimer && p.grabbedTimer > 0) {
      p.grabbedTimer -= dt;
      p.vx = 0;
      p.vy = 0;
      p.expression = 'panicked';
      if (p.grabbedTimer <= 0) {
        const backProbeX = p.x - 55;
        const safeBehind = this.platforms.some(
          (pl) => !pl.broken && backProbeX + p.w > pl.x + 12 && backProbeX < pl.x + pl.w - 12 && pl.y >= p.y
        );
        p.vy = 110;
        p.vx = safeBehind ? -120 : 0;
        p.invulnTimer = 1.35;
        p.speechText = 'WAIT WHAT?!';
        p.speechTimer = 1.7;
      }
      return;
    }

    // Timers
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if ((p.landTimer ?? 0) > 0) p.landTimer = Math.max(0, (p.landTimer ?? 0) - dt);
    if ((p.hurtTimer ?? 0) > 0) p.hurtTimer = Math.max(0, (p.hurtTimer ?? 0) - dt);

    if (p.grounded && Math.abs(p.vx) < 18 && !this.boss.active && !this.fateHand.active) {
      p.idleTimer = (p.idleTimer ?? 0) + dt;
    } else {
      p.idleTimer = 0;
    }

    // Natural looking left/right when idle, or tracking overhead Fate Hand
    if (this.fateHand.active && !this.boss.active) {
      const handWorldX = this.fateHand.screenLocked
        ? this.camX + this.fateHand.x * this.viewWidth
        : this.fateHand.x;
      p.lookDir = handWorldX > p.x + p.w / 2 + 12 ? 1 : handWorldX < p.x + p.w / 2 - 12 ? -1 : 0;
    } else if ((p.idleTimer ?? 0) > 0.9) {
      const g = Math.sin(this.elapsedTime * 1.45);
      p.lookDir = g > 0.62 ? 1 : g < -0.62 ? -1 : 0;
    } else {
      p.lookDir = 0;
    }

    if (p.speechTimer > 0) {
      p.speechTimer -= dt;
      p.isTalking = true;
      this.talkBlipTimer -= dt;
      if (this.talkBlipTimer <= 0 && p.speechText.length > 1) {
        this.talkBlipTimer = 0.13;
        sound.playTalkBlip(Math.floor(this.elapsedTime * 10));
      }
    } else {
      p.isTalking = false;
    }
    if (p.shrugTimer && p.shrugTimer > 0) {
      p.shrugTimer = Math.max(0, p.shrugTimer - dt);
    }
    if (p.expressionTimer > 0) {
      p.expressionTimer -= dt;
      if (p.expressionTimer <= 0) {
        p.expression = p.energy < 38 ? 'exhausted' : 'normal';
      }
    } else {
      // Dynamic context/action/level-based facial expression
      const nearHazard = this.hazards.some(
        (h) =>
          h.active &&
          Math.abs(h.x + h.w / 2 - (p.x + p.w / 2)) < 165 &&
          Math.abs(h.y + h.h / 2 - (p.y + p.h / 2)) < 90
      );
      const handThreatNear =
        this.fateHand.active &&
        (this.fateHand.slamState !== 'idle' ||
          this.fateHand.pose === 'grab' ||
          this.fateHand.pose === 'point_down');
      let nearEdgeOrCracking = false;
      if (p.grounded) {
        for (const plat of this.platforms) {
          if (plat.broken) continue;
          if (
            p.x + p.w - 4 > plat.x &&
            p.x + 4 < plat.x + plat.w &&
            Math.abs(p.y + p.h - plat.y) <= 6
          ) {
            if (
              plat.triggered ||
              (plat.crackLevel ?? 0) >= 1 ||
              plat.mirage ||
              p.x + p.w > plat.x + plat.w - 16 ||
              p.x < plat.x + 14
            ) {
              nearEdgeOrCracking = true;
            }
            break;
          }
        }
      }

      if ((p.hurtTimer ?? 0) > 0) {
        p.expression = 'hurt';
      } else if (p.energy < 38) {
        p.expression = 'exhausted';
      } else if (handThreatNear) {
        p.expression = 'scared';
      } else if (!p.grounded && p.vy > 340) {
        p.expression = 'panicked';
      } else if (nearEdgeOrCracking || nearHazard) {
        p.expression = 'nervous';
      } else if (p.dashTimer > 0 || this.boss.active || (p.comboCount ?? 0) >= 3) {
        p.expression = 'determined';
      } else {
        p.expression = 'normal';
      }
    }

    // Periodic sweat particles when stressed, panicked, or low energy
    if (p.energy < 42 || p.expression === 'panicked' || p.expression === 'exhausted') {
      this.sweatTimer += dt;
      if (this.sweatTimer >= (p.expression === 'panicked' ? 0.22 : 0.45)) {
        this.sweatTimer = 0;
        this.spawnParticle({
          x: p.x + (p.facing > 0 ? 4 : p.w - 4),
          y: p.y + 12,
          vx: -p.facing * (45 + Math.random() * 40),
          vy: -80 - Math.random() * 60,
          size: 3.5,
          life: 0.48,
          color: '#00e5ff',
          kind: 'sweat',
        });
      }
    }

    // Squash & stretch recovery
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    // Coyote & jump buffer
    if (p.grounded) {
      p.coyoteTimer = diffCfg.coyoteTime;
      p.jumpsLeft = p.maxJumps;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (this.input.jumpJustPressed) {
      p.jumpBufferTimer = 0.13;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    // Update dash / streak afterimages
    if (!p.afterimages) p.afterimages = [];
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 4.2;
      if (p.afterimages[i].alpha <= 0.02) {
        p.afterimages.splice(i, 1);
      }
    }
    if ((p.dashTimer > 0 || p.fastFalling || (p.comboCount ?? 0) >= 4) && Math.floor(this.elapsedTime * 42) !== Math.floor((this.elapsedTime - dt) * 42)) {
      p.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        squashX: p.squashX,
        squashY: p.squashY,
        alpha: p.dashTimer > 0 ? 0.42 : 0.22,
      });
      if (p.afterimages.length > 5) p.afterimages.shift();
    }

    // Focus Dash
    if (this.input.dashJustPressed && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashTimer = 0.17;
      p.dashCooldown = 0.95;
      p.invulnTimer = Math.max(p.invulnTimer, 0.22);
      p.vx = p.facing * (charCfg.moveSpeed * 2.2);
      p.vy = 0;
      p.fastFalling = false;
      p.wallSliding = 0;
      p.squashX = 1.26;
      p.squashY = 0.8;
      sound.playDash();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h * 0.6, 'dust', 6, '#333333');
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.fastFalling = false;
    } else {
      // Horizontal movement
      const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      const targetVx = moveDir * charCfg.moveSpeed;
      const accel = p.grounded ? 19 : 13;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
      if (moveDir !== 0) {
        p.facing = moveDir > 0 ? 1 : -1;
      }

      // Gravity + apex hang-time + variable jump cut + fast-fall stomp dive + Note Umbrella glide
      const apexBoost = !p.grounded && Math.abs(p.vy) < 115 && this.input.jumpHeld ? 0.65 : 1;
      p.vy += GRAVITY * apexBoost * dt;
      if (!this.input.jumpHeld && p.vy < -240) {
        p.vy += GRAVITY * 1.15 * dt;
      }
      if (!p.grounded && this.input.down && !p.wallSliding) {
        p.fastFalling = true;
        p.vy = Math.max(p.vy, 680);
        p.squashX = 0.84;
        p.squashY = 1.18;
      } else {
        p.fastFalling = false;
      }
      if (this.equippedGadget === 'note_umbrella' && !p.grounded && !p.fastFalling && this.input.jumpHeld && p.vy > 80) {
        p.vy = Math.min(p.vy, 210);
        p.gliding = true;
      } else {
        p.gliding = false;
      }
      if (p.wallSliding && p.vy > 140) {
        p.vy = 140;
      }
      p.vy = Math.min(p.vy, 920);
    }

    // Execute Jump (coyote, wall-jump, or double jump)
    if (p.jumpBufferTimer > 0) {
      if (p.coyoteTimer > 0) {
        p.vy = -charCfg.jumpForce;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsLeft = p.maxJumps - 1;
        p.squashX = 0.8;
        p.squashY = 1.24;
        sound.playJump(false);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, 'dust', 5, '#666666');
      } else if (p.wallSliding) {
        const kickDir = (-p.wallSliding) as 1 | -1;
        p.vx = kickDir * (charCfg.moveSpeed * 1.08);
        p.vy = -charCfg.jumpForce * 0.94;
        p.facing = kickDir;
        p.wallSliding = 0;
        p.jumpBufferTimer = 0;
        p.jumpsLeft = Math.max(1, p.jumpsLeft);
        p.squashX = 0.78;
        p.squashY = 1.25;
        sound.playWallJump();
        this.spawnBurst(p.x + (kickDir > 0 ? 0 : p.w), p.y + p.h * 0.5, 'dust', 6, '#00e5ff');
      } else if (p.jumpsLeft > 0) {
        p.vy = -charCfg.jumpForce * 0.92;
        p.jumpBufferTimer = 0;
        p.jumpsLeft -= 1;
        p.squashX = 0.82;
        p.squashY = 1.2;
        sound.playJump(true);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, 'dust', 6, '#00e5ff');
      }
    }

    // Move horizontally & clamp left boundary
    p.x += p.vx * dt;
    if (p.x < 20) {
      p.x = 20;
      p.vx = 0;
    }

    // Boss arena lock
    if (this.boss.active && !this.boss.defeated) {
      const minX = this.boss.arenaX + 12;
      const maxX = this.boss.arenaX + this.boss.arenaWidth - p.w - 12;
      if (p.x < minX) p.x = minX;
      if (p.x > maxX) p.x = maxX;
    }

    // Resolve horizontal platform overlap & detect wall-slide contact
    let nextWallSlide: -1 | 0 | 1 = 0;
    for (const plat of this.platforms) {
      if (plat.broken) continue;
      if (
        p.x < plat.x + plat.w &&
        p.x + p.w > plat.x &&
        p.y + 6 < plat.y + plat.h &&
        p.y + p.h - 8 > plat.y
      ) {
        if (p.vx > 0) {
          p.x = plat.x - p.w;
          p.vx = 0;
          if (!p.grounded && p.vy > 0 && plat.h >= 44 && this.input.right) {
            nextWallSlide = 1;
          }
        } else if (p.vx < 0) {
          p.x = plat.x + plat.w;
          p.vx = 0;
          if (!p.grounded && p.vy > 0 && plat.h >= 44 && this.input.left) {
            nextWallSlide = -1;
          }
        }
      }
    }
    p.wallSliding = nextWallSlide;
    if (nextWallSlide !== 0 && Math.random() < 0.35) {
      this.spawnParticle({
        x: p.x + (nextWallSlide === 1 ? p.w : 0),
        y: p.y + p.h * 0.45,
        vx: -nextWallSlide * 25,
        vy: -30,
        size: 3,
        life: 0.28,
        color: '#737373',
        kind: 'dust',
      });
    }

    // Move vertically & check landings
    const prevBottom = p.y + p.h;
    const wasGrounded = p.grounded;
    p.y += p.vy * dt;
    p.grounded = false;

    for (const plat of this.platforms) {
      if (plat.broken) continue;
      const overlapX = p.x + p.w - 4 > plat.x && p.x + 4 < plat.x + plat.w;
      if (!overlapX) continue;

      const snapTol =
        plat.kind === 'moving' ? Math.max(16, Math.abs(plat.vy ?? 0) * dt + 14) : 16;
      const nearMovingFloor =
        plat.kind === 'moving' && (plat.vy ?? 0) > 0 && p.vy >= 0 && p.y + p.h >= plat.y - snapTol && prevBottom <= plat.y + snapTol;

      if ((p.vy >= 0 && prevBottom <= plat.y + snapTol && p.y + p.h >= plat.y) || nearMovingFloor) {
        p.y = plat.y - p.h;

        if (plat.kind === 'bouncy') {
          p.vy = -charCfg.jumpForce * (p.fastFalling ? 1.54 : 1.42);
          p.grounded = false;
          p.fastFalling = false;
          p.jumpsLeft = 1;
          p.dashCooldown = Math.min(p.dashCooldown, 0.2);
          p.squashX = 0.74;
          p.squashY = 1.3;
          plat.bounceTimer = 0.28;
          sound.playBounce();
          this.spawnBurst(p.x + p.w / 2, plat.y, 'spark', 10, '#00e5ff');
          continue;
        }

        const wasFastFalling = Boolean(p.fastFalling);
        p.vy = 0;
        p.grounded = true;
        p.fastFalling = false;
        p.wallSliding = 0;

        if (!wasGrounded) {
          p.squashX = wasFastFalling ? 1.3 : 1.2;
          p.squashY = wasFastFalling ? 0.72 : 0.82;
          p.landTimer = 0.16;
          this.spawnBurst(p.x + p.w / 2, plat.y, 'dust', wasFastFalling ? 8 : 4, '#777777');
          if (wasFastFalling) {
            this.shakeMag = Math.max(this.shakeMag, 4.5);
          }

          // Focus Streak Combo on distinct platform hops
          if (plat.id !== this.lastLandedPlatformId) {
            this.lastLandedPlatformId = plat.id;
            if ((p.comboTimer ?? 0) > 0) {
              p.comboCount = (p.comboCount ?? 0) + 1;
              if (p.comboCount >= 3) {
                const bonus = Math.round(p.comboCount * 15 * diffCfg.scoreMult);
                this.score += bonus;
                sound.playCombo(p.comboCount);
                this.spawnFloatingText(
                  p.x + p.w / 2,
                  p.y - 22,
                  p.comboCount >= 5 ? `x${p.comboCount} LOCKED IN!` : `x${p.comboCount} STREAK!`,
                  '#0891b2'
                );
              }
            } else {
              p.comboCount = 1;
            }
            p.comboTimer = 2.8;
          }
        }

        // Moving platform carry
        if (plat.kind === 'moving' && plat.vx) {
          p.x += plat.vx * dt;
        }

        // Mirage / Flip Word Trap!
        if (plat.mirage && !plat.flipped) {
          plat.flipped = true;
          plat.label = plat.flipLabel ?? 'RETEST';
          plat.crackLevel = 2;
          plat.triggered = true;
          plat.triggerTimer = 0.65;
          p.vy = -340;
          p.vx = -p.facing * 140;
          p.grounded = false;
          p.speechText = 'WAIT WHAT?!';
          p.speechTimer = 1.8;
          p.expression = 'surprised';
          p.expressionTimer = 1.6;
          this.zoomTimer = 0.45;
          sound.playRecordScratch();
          this.spawnFloatingText(plat.x + plat.w / 2, plat.y - 24, 'PLOT TWIST!', '#ef4444');
          continue;
        }

        // Shatter trigger on landing
        if (plat.kind === 'shatter' && !plat.triggered) {
          plat.triggered = true;
          plat.triggerTimer = plat.shatterDelay ?? 0.42;
        }

        // Goal milestone reached!
        if (plat.kind === 'goal') {
          if (!this.boss.active || this.boss.defeated) {
            this.handleLevelGoalReached();
            return;
          }
        }
      } else if (p.vy < 0 && p.y <= plat.y + plat.h && p.y + p.h > plat.y + plat.h) {
        // Head bonk
        p.y = plat.y + plat.h;
        p.vy = 0;
      }
    }

    // Touching the Goal Flag pole or banner directly also completes the stage
    if (!this.boss.active || this.boss.defeated) {
      for (const plat of this.platforms) {
        if (plat.broken || plat.kind !== 'goal') continue;
        const poleLeft = plat.x + plat.w - 48;
        const poleRight = plat.x + plat.w + 22;
        if (
          p.x + p.w >= poleLeft &&
          p.x <= poleRight &&
          p.y + p.h >= plat.y - 112 &&
          p.y <= plat.y + plat.h
        ) {
          this.handleLevelGoalReached();
          return;
        }
      }
    }

    if (p.grounded && Math.abs(p.vx) > 25) {
      p.runCycle += dt * (Math.abs(p.vx) / 260);
    }

    // Track distance score
    if (p.x > this.maxReachedX) {
      const gained = (p.x - this.maxReachedX) * 0.15 * diffCfg.scoreMult;
      this.score += gained;
      this.maxReachedX = p.x;
    }

    // Fall into abyss -> respawn at last checkpoint with energy penalty!
    if (p.y > FALL_DEATH_Y) {
      this.attemptsCount += 1;
      const fallDamage = Math.round(28 * diffCfg.damageMult);
      p.energy = Math.max(0, p.energy - fallDamage);
      sound.playHit();
      this.shakeMag = 10;

      if (p.energy <= 0) {
        this.triggerGameOver('Fell into the gap of expectations!');
        return;
      }

      // Respawn safely at checkpoint
      p.x = p.checkpointX;
      p.y = p.checkpointY - p.h - 10;
      p.vx = 0;
      p.vy = 0;
      p.invulnTimer = 1.6;
      p.expression = 'panicked';
      p.expressionTimer = 1.4;
      p.speechText = `${this.attemptsCount}${this.attemptsOrdinal(this.attemptsCount)} Attempt!`;
      p.speechTimer = 1.8;
      this.saveActiveRun();
      this.emitHud();
    }
  }

  private attemptsOrdinal(n: number): string {
    if (n % 10 === 1 && n % 100 !== 11) return 'st';
    if (n % 10 === 2 && n % 100 !== 12) return 'nd';
    if (n % 10 === 3 && n % 100 !== 13) return 'rd';
    return 'th';
  }

  private updateHazards(dt: number) {
    const diffCfg = DIFFICULTIES[this.difficulty];
    const p = this.player;

    for (const h of this.hazards) {
      if (!h.active) continue;

      if (h.kind === 'falling_grade' || h.kind === 'pencil') {
        h.y += h.vy * diffCfg.hazardSpeedMult * dt;
        if (h.y > 540) {
          h.active = false;
        }
      } else if (h.kind === 'paper_leak' && h.vy > 0) {
        // Fluttering leaked exam papers dropped by Authority
        h.y += h.vy * diffCfg.hazardSpeedMult * dt;
        h.x = h.originX + Math.sin(this.elapsedTime * 4.6 + h.phase) * 24;
        if (h.y > 540) {
          h.active = false;
        }
      } else if (h.kind === 'fee_hike' && h.vy > 0 && h.vx === 0 && (h.patrolRange ?? 0) >= 300) {
        h.y += h.vy * diffCfg.hazardSpeedMult * dt;
        if (h.y > 540) {
          h.active = false;
        }
      } else if (h.kind === 'shockwave') {
        h.x += h.vx * diffCfg.hazardSpeedMult * dt;
        if (Math.abs(h.x - h.originX) > (h.patrolRange ?? 520)) {
          h.active = false;
        }
      } else if (h.kind === 'rocket') {
        // Wait for telegraph when within active camera range
        const distToPlayer = Math.abs(h.x - p.x);
        if (h.telegraphTimer && h.telegraphTimer > 0) {
          if (distToPlayer < 580) {
            h.telegraphTimer -= dt;
            if (h.telegraphTimer <= 0) {
              sound.playDash();
              this.spawnFloatingText(h.x - 40, h.y - 16, 'ROCKET!', '#ef4444');
            }
          }
          continue;
        }
        h.x += h.vx * diffCfg.hazardSpeedMult * dt;
        // Slight vertical homing toward player's height
        if (h.homing && h.x > p.x) {
          const dy = p.y + p.h * 0.45 - (h.y + h.h / 2);
          h.y += Math.sign(dy) * Math.min(Math.abs(dy), 55 * dt);
        }
        // Exhaust smoke particles
        if (Math.random() < 0.45) {
          this.spawnParticle({
            x: h.x + h.w,
            y: h.y + h.h / 2,
            vx: 50 + Math.random() * 40,
            vy: (Math.random() - 0.5) * 35,
            size: 4 + Math.random() * 3,
            life: 0.3,
            color: '#666666',
            kind: 'dust',
          });
        }
        if (h.x < this.camX - 240) {
          h.active = false;
        }
      } else if (h.kind === 'clock_trap') {
        // Spinning lethal clock hand
        h.angle = ((h.angle ?? 0) + dt * 3.1 * diffCfg.hazardSpeedMult) % (Math.PI * 2);
      } else {
        const speedMult = diffCfg.hazardSpeedMult;
        h.x += h.vx * speedMult * dt;
        h.y += h.vy * speedMult * dt;
        const range = h.patrolRange ?? 90;
        if (h.vx !== 0 && Math.abs(h.x - h.originX) > range) {
          h.vx = -h.vx;
          h.x = h.originX + Math.sign(h.x - h.originX) * range;
        }
        if (h.vy !== 0 && Math.abs(h.y - h.originY) > range) {
          h.vy = -h.vy;
          h.y = h.originY + Math.sign(h.y - h.originY) * range;
        }
      }

      // Collision with student
      const pad = 6;
      let hit =
        p.x + p.w - pad > h.x &&
        p.x + pad < h.x + h.w &&
        p.y + p.h - pad > h.y &&
        p.y + pad < h.y + h.h;

      // Also check sweeping minute hand collision for clock_trap
      if (!hit && h.kind === 'clock_trap') {
        const cx = h.x + h.w / 2;
        const cy = h.y + h.h / 2;
        const ang = h.angle ?? 0;
        const tipX = cx + Math.cos(ang) * 38;
        const tipY = cy + Math.sin(ang) * 38;
        if (
          tipX > p.x + 2 &&
          tipX < p.x + p.w - 2 &&
          tipY > p.y + 4 &&
          tipY < p.y + p.h - 2
        ) {
          hit = true;
        }
      }

      if (hit) {
        // Stomp check for stompable ground hazards (or fast-fall dive on distraction)
        const canStomp = h.stompable || (Boolean(p.fastFalling) && h.kind === 'distraction');
        const isStomping =
          canStomp &&
          !h.lethal &&
          p.vy > 40 &&
          p.y + p.h - p.vy * dt <= h.y + 22;

        if (isStomping) {
          h.active = false;
          const diveBonus = Boolean(p.fastFalling);
          p.fastFalling = false;
          p.vy = -CHARACTERS[this.character].jumpForce * (diveBonus ? 0.92 : 0.8);
          p.jumpsLeft = 1;
          p.dashCooldown = 0;
          p.energy = Math.min(p.maxEnergy, p.energy + (diveBonus ? 10 : 6));
          p.comboCount = (p.comboCount ?? 0) + 1;
          p.comboTimer = 3.0;
          const pts = Math.round((diveBonus ? 110 : 75) * diffCfg.scoreMult);
          this.score += pts;
          sound.playStompCrush();
          this.shakeMag = Math.max(this.shakeMag, diveBonus ? 7 : 4);
          this.spawnBurst(h.x + h.w / 2, h.y + h.h / 2, 'brick', 10, '#444444');
          this.spawnFloatingText(
            h.x + h.w / 2,
            h.y - 12,
            diveBonus ? `+${pts} SMASH! +10%` : `+${pts} CRUSHED!`,
            '#0891b2'
          );
          continue;
        }

        if (p.invulnTimer <= 0) {
          if (h.lethal) {
            h.active = false;
            this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'spark', 18, '#ef4444');
            this.killPlayerLethal(h.kind);
            return;
          }
          if (h.kind === 'rocket') {
            h.active = false;
          }
          this.damagePlayer(Math.round(h.damage * diffCfg.damageMult), h.kind);
        }
      }
    }

    if (this.hazards.length > 40) {
      this.hazards = this.hazards.filter((h) => h.active);
    }
  }

  private killPlayerLethal(source: Hazard['kind']) {
    const p = this.player;
    if (this.bonusShieldCharges > 0) {
      this.bonusShieldCharges = 0;
      p.shieldActive = this.equippedGadget === 'deadline_shield' && this.gadgetCharges > 0;
      p.invulnTimer = 2.0;
      p.vy = -340;
      p.speechText = 'SHIELD SAVED!';
      p.speechTimer = 1.6;
      sound.playShieldBreak();
      this.shakeMag = 10;
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'spark', 16, '#00e5ff');
      this.spawnFloatingText(p.x + p.w / 2, p.y - 24, 'SHIELD ABSORBED!', '#0891b2');
      return;
    }
    if (this.equippedGadget === 'deadline_shield' && this.gadgetCharges > 0) {
      this.gadgetCharges = 0;
      p.shieldActive = false;
      p.invulnTimer = 2.0;
      p.vy = -340;
      p.speechText = 'SHIELD SAVED!';
      p.speechTimer = 1.6;
      sound.playShieldBreak();
      this.shakeMag = 10;
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'spark', 16, '#00e5ff');
      this.spawnFloatingText(p.x + p.w / 2, p.y - 24, 'SHIELD ABSORBED!', '#0891b2');
      return;
    }

    p.energy = 0;
    p.expression = 'panicked';
    p.speechText = source === 'rocket' ? 'ROCKET?!' : 'TIME UP!!';
    p.speechTimer = 1.5;
    p.isTalking = true;
    this.hitstopTimer = 0.08;
    this.shakeMag = 16;
    this.zoomTimer = 0.6;
    sound.playSlamImpact();

    const reasons: Record<string, string> = {
      rocket: 'Blasted out of the sky by a Deadline Rocket!',
      clock_trap: 'Sliced by the Giant Ticking Clock of Deadlines!',
      alarm_clock: 'Killed by a runaway Alarm Clock!',
    };
    this.triggerGameOver(reasons[source] ?? 'Struck down by an unexpected trap!');
  }

  private damagePlayer(amount: number, source: string) {
    const p = this.player;
    if (this.bonusShieldCharges > 0) {
      this.bonusShieldCharges = 0;
      p.shieldActive = this.equippedGadget === 'deadline_shield' && this.gadgetCharges > 0;
      p.invulnTimer = 1.8;
      p.vy = -260;
      p.speechText = 'BLOCKED!';
      p.speechTimer = 1.2;
      sound.playShieldBreak();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'spark', 12, '#00e5ff');
      this.spawnFloatingText(p.x + p.w / 2, p.y - 20, 'SHIELD BLOCKED!', '#0891b2');
      return;
    }
    if (this.equippedGadget === 'deadline_shield' && this.gadgetCharges > 0) {
      this.gadgetCharges = 0;
      p.shieldActive = false;
      p.invulnTimer = 1.8;
      p.vy = -260;
      p.speechText = 'BLOCKED!';
      p.speechTimer = 1.2;
      sound.playShieldBreak();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'spark', 12, '#00e5ff');
      return;
    }

    p.energy = Math.max(0, p.energy - amount);
    p.invulnTimer = 1.25;
    p.hurtTimer = 0.45;
    p.idleTimer = 0;
    p.vy = -300;
    p.vx = -p.facing * 180;
    p.expression = 'hurt';
    p.expressionTimer = 0.85;
    const hurtLines: Record<string, string> = {
      distraction: 'Distracted!',
      paper_leak: 'PAPER LEAK?!',
      server_crash: 'SERVER DOWN?!',
      fee_hike: 'FEE HIKE?!',
      boss_slam: 'NOT FAIR!!',
    };
    p.speechText = hurtLines[source] ?? 'Ouch! Stress!';
    p.speechTimer = 1.35;
    p.isTalking = true;

    this.hitstopTimer = 0.045;
    this.shakeMag = 11;
    sound.playHit();
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'spark', 10, '#ef4444');
    if (source === 'paper_leak') {
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 'confetti', 8, '#fdfbf5');
    }
    this.spawnFloatingText(
      p.x + p.w / 2,
      p.y - 16,
      source === 'paper_leak' ? `PAPER LEAK! -${amount}%` : `-${amount}%`,
      '#ef4444'
    );

    if (p.energy <= 0) {
      const reasons: Record<string, string> = {
        paper_plane: 'Overwhelmed by pop quizzes and flying assignments!',
        book_stack: 'Crushed under a mountain of unread textbooks!',
        alarm_clock: 'Ran out of time against ticking deadlines!',
        clock_trap: 'Caught in a deadly time-trap clock!',
        rocket: 'Blasted by a Deadline Rocket!',
        distraction: 'Lost focus to endless distractions!',
        rejection_stamp: 'Too many harsh rejection stamps!',
        deadline_blade: 'Cut down by impossible deadlines!',
        falling_grade: 'Buried under failing exam grades!',
        paper_leak: 'Exam cancelled due to a Paper Leak — back to square one!',
        server_crash: 'Application portal crashed right before the deadline!',
        fee_hike: 'Crushed by sudden exam & coaching fee hikes!',
        boss_slam: 'Crushed by the Authority Hand!',
      };
      this.triggerGameOver(reasons[source] ?? 'Overwhelmed by student life stress!');
    }
  }

  private updatePickups(dt: number) {
    const p = this.player;
    const charCfg = CHARACTERS[this.character];
    const diffCfg = DIFFICULTIES[this.difficulty];
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    for (const item of this.pickups) {
      if (item.collected) continue;

      // Magnet pull for coins toward character center
      const dxCenter = px - item.x;
      const dyCenter = py - item.y;
      const centerDist = Math.hypot(dxCenter, dyCenter);
      if (item.kind === 'coin' && centerDist < charCfg.coinMagnet) {
        item.x += (dxCenter / Math.max(centerDist, 1)) * 280 * dt;
        item.y += (dyCenter / Math.max(centerDist, 1)) * 280 * dt;
      }

      // Accurate player AABB-to-pickup check (fixes 90px tall player missing ground-level flags!)
      let hit = false;
      if (item.kind === 'checkpoint') {
        hit =
          p.x + p.w >= item.x - 26 &&
          p.x <= item.x + 38 &&
          p.y + p.h >= item.y - 76 &&
          p.y <= item.y + 18;
      } else {
        const nearestX = Math.max(p.x, Math.min(item.x, p.x + p.w));
        const nearestY = Math.max(p.y, Math.min(item.y, p.y + p.h));
        hit = Math.hypot(item.x - nearestX, item.y - nearestY) < item.r + 14;
      }

      if (hit) {
        item.collected = true;
        if (item.kind === 'coin') {
          this.coins += 1;
          const prevSaved = loadProgress();
          saveProgress({ totalCoins: (prevSaved.totalCoins ?? 0) + 1 });
          const pts = Math.round(25 * diffCfg.scoreMult);
          this.score += pts;
          p.energy = Math.min(p.maxEnergy, p.energy + 3.5);
          sound.playCoin();
          this.spawnBurst(item.x, item.y, 'spark', 5, '#00e5ff');
          this.spawnFloatingText(item.x, item.y - 10, `+${pts}`);
        } else if (item.kind === 'coffee') {
          p.energy = Math.min(p.maxEnergy, p.energy + 24);
          this.score += Math.round(50 * diffCfg.scoreMult);
          const prevSaved = loadProgress();
          const nextChai = (prevSaved.chaiDrunkCount ?? 0) + 1;
          saveProgress({ chaiDrunkCount: nextChai });
          if (nextChai >= 5) {
            unlockAchievement('chai_lover');
          }
          p.expression = 'happy';
          p.expressionTimer = 1.4;
          p.speechText = 'Chai Power!';
          p.speechTimer = 1.2;
          sound.playCoffee();
          this.spawnBurst(item.x, item.y, 'spark', 10, '#00e5ff');
          this.spawnFloatingText(item.x, item.y - 14, '+24% ENERGY', '#0891b2');
        } else if (item.kind === 'checkpoint') {
          p.checkpointX = item.x - p.w / 2;
          p.checkpointY = item.y;
          p.hasCheckpointSaved = true;
          p.energy = Math.min(p.maxEnergy, p.energy + 22);
          p.expression = 'happy';
          p.expressionTimer = 1.4;
          p.speechText = 'Saved!';
          p.speechTimer = 1.5;
          sound.playCheckpoint();
          this.saveActiveRun();
          this.emitHud();
          this.spawnBurst(item.x, item.y - 40, 'confetti', 12, '#00e5ff');
          this.spawnFloatingText(item.x, item.y - 68, 'CHECKPOINT SAVED!', '#0891b2');
        } else if (item.kind === 'boss_page') {
          this.boss.pagesCollected += 1;
          this.boss.hp = Math.max(0, this.boss.maxHp - 1);
          this.score += Math.round(150 * diffCfg.scoreMult);
          sound.playCheckpoint();
          this.spawnBurst(item.x, item.y, 'spark', 12, '#00e5ff');
          this.spawnFloatingText(item.x, item.y - 18, '+150 KEY!', '#0891b2');

          if (this.boss.pagesCollected >= this.boss.pagesRequired) {
            this.defeatBoss();
          }
        }
      }
    }
  }

  private updateBossAndFateHand(dt: number) {
    const diffCfg = DIFFICULTIES[this.difficulty];
    const p = this.player;

    // Active Intelligent Hand AI outside Boss arena!
    if (!this.boss.active) {
      const h = this.fateHand;

      // Track player idling/camping
      if (Math.abs(p.vx) < 18 && p.grounded) {
        h.idleWatchTimer = (h.idleWatchTimer ?? 0) + dt;
      } else {
        h.idleWatchTimer = 0;
      }

      if (h.active && (h.aiState === 'intro' || h.aiState === 'reacting')) {
        h.timer -= dt;
        const zigSwayY = h.timer > 0 ? Math.sin(this.elapsedTime * 5.2) * 8 : 0;
        h.y += (h.targetY + zigSwayY - h.y) * Math.min(1, dt * 8);
        if (h.screenLocked && h.timer > 0) {
          h.x += Math.cos(this.elapsedTime * 2.8) * 0.03 * dt;
        }
        if (h.timer <= 0) {
          h.targetY = -160;
          if (h.y < -120) {
            h.active = false;
            h.aiState = 'patrol';
          }
        }
      } else if (h.active && h.slamState !== 'idle') {
        // Executing mid-level Hand Slam!
        if (h.slamState === 'telegraph') {
          h.slamTimer -= dt;
          h.y = 75 + Math.sin(this.elapsedTime * 38) * 5;
          if (h.slamTimer <= 0) {
            h.slamState = 'dropping';
            h.bannerText = '';
          }
        } else if (h.slamState === 'dropping') {
          h.y += 1450 * dt;
          const targetGroundY = p.y + p.h - 20;
          if (h.y >= targetGroundY) {
            h.y = targetGroundY;
            h.slamState = 'impact';
            h.slamTimer = 0.35;
            sound.playSlamImpact();
            this.shakeMag = 12;
            this.spawnBurst(h.x, h.y + 24, 'brick', 10, '#666666');

            // Damage player if caught directly under fist
            if (Math.abs(p.x + p.w / 2 - h.x) < 46 && Math.abs(p.y + p.h - (h.y + 24)) < 55 && p.invulnTimer <= 0) {
              this.damagePlayer(Math.round(22 * diffCfg.damageMult), 'boss_slam');
            }
          }
        } else if (h.slamState === 'impact') {
          h.slamTimer -= dt;
          if (h.slamTimer <= 0) h.slamState = 'rising';
        } else if (h.slamState === 'rising') {
          h.y -= 520 * dt;
          if (h.y <= -140) {
            h.slamState = 'idle';
            h.active = false;
            h.aiState = 'patrol';
            h.aiCooldown = Math.max(4.5, 7.2 - Math.min(2.2, this.levelIndex * 0.02));
          }
        }
      } else {
        // Patrol cooldown -> Gov/Authority Hand drops in to make easy things harder or punish standing still!
        h.aiCooldown = (h.aiCooldown ?? 5.5) - dt;
        const playerCamping = (h.idleWatchTimer ?? 0) > 3.5;

        if ((h.aiCooldown <= 0 || playerCamping) && p.x > 340) {
          h.idleWatchTimer = 0;
          h.aiCooldown = Math.max(4.4, 6.8 - Math.min(2.2, this.levelIndex * 0.02));

          // Pick Authority sabotage action!
          const actionRoll = playerCamping ? 0.92 : Math.random();

          if (actionRoll < 0.28) {
            // 1. Authority changes the rules on an upcoming easy platform!
            const targetPlat = this.platforms.find(
              (pl) =>
                !pl.broken &&
                pl.kind !== 'goal' &&
                pl.kind !== 'brick' &&
                !pl.triggered &&
                pl.x > p.x + p.w + 22 &&
                pl.x < p.x + 310
            );
            if (targetPlat) {
              targetPlat.triggered = true;
              targetPlat.crackLevel = 2;
              targetPlat.triggerTimer = 1.05;
              if (targetPlat.kind === 'word') {
                targetPlat.label =
                  targetPlat.label === 'EASY PASS' || targetPlat.label === 'MERIT LIST'
                    ? 'CANCELLED!'
                    : 'RE-EXAM!';
              }
              this.spawnFloatingText(targetPlat.x + targetPlat.w / 2, targetPlat.y - 22, 'RULE CHANGED!', '#ef4444');
            }
            h.active = true;
            h.screenLocked = true;
            h.aiState = 'reacting';
            h.x = 0.68;
            h.y = -60;
            h.targetY = 102;
            h.pose = 'snap';
            h.bannerText = 'RULE CHANGED!';
            h.timer = 1.75;
            sound.playHandSnap();
            p.speechText = 'NOT FAIR!!';
            p.speechTimer = 1.4;
            p.isTalking = true;
          } else if (actionRoll < 0.52) {
            // 2. Authority triggers a PAPER LEAK rain ahead of the student!
            h.active = true;
            h.screenLocked = true;
            h.aiState = 'reacting';
            h.x = 0.72;
            h.y = -60;
            h.targetY = 102;
            h.pose = 'point_down';
            h.bannerText = 'PAPER LEAK!';
            h.timer = 1.85;
            sound.playRecordScratch();

            for (let k = 0; k < 2; k++) {
              const lx = p.x + 115 + k * 145;
              this.hazards.push({
                id: `ai_leak_${Date.now()}_${k}`,
                kind: 'paper_leak',
                x: lx,
                y: -28 - k * 55,
                w: 48,
                h: 40,
                vx: 0,
                vy: 175 * diffCfg.hazardSpeedMult,
                originX: lx,
                originY: -28,
                patrolRange: 600,
                phase: k * 1.7,
                damage: 24,
                active: true,
                label: 'PAPER LEAK',
              });
            }
            this.spawnFloatingText(p.x + 150, p.y - 42, 'PAPER LEAK!', '#dc2626');
            p.speechText = 'PAPER LEAK?!';
            p.speechTimer = 1.5;
            p.expression = 'surprised';
            p.expressionTimer = 1.5;
          } else if (actionRoll < 0.74) {
            // 3. Authority launches Server Down / Fee Hike / Deadline Rocket!
            const useServerOrFee = Math.random() < 0.55;
            h.active = true;
            h.screenLocked = true;
            h.aiState = 'reacting';
            h.x = 0.74;
            h.y = -60;
            h.targetY = 105;
            h.pose = 'point_down';
            h.bannerText = useServerOrFee ? 'SERVER DOWN!' : 'DEADLINE!';
            h.timer = 1.75;
            sound.playHandSnap();

            const rx = this.camX + this.viewWidth + 40;
            const ry = Math.max(185, Math.min(390, p.y + 16));
            if (useServerOrFee) {
              const isFee = Math.random() < 0.45;
              if (isFee) h.bannerText = 'FEE HIKE!';
              this.hazards.push({
                id: `ai_auth_${Date.now()}`,
                kind: isFee ? 'fee_hike' : 'server_crash',
                x: rx - 20,
                y: ry - 12,
                w: isFee ? 52 : 58,
                h: isFee ? 44 : 42,
                vx: -(195 * diffCfg.hazardSpeedMult),
                vy: 0,
                originX: rx - 20,
                originY: ry - 12,
                patrolRange: 950,
                phase: 0,
                damage: 22,
                active: true,
                label: isFee ? 'FEE HIKE' : 'SERVER DOWN',
              });
              p.speechText = isFee ? 'FEE HIKE?!' : 'SERVER DOWN?!';
            } else {
              this.hazards.push({
                id: `ai_rocket_${Date.now()}`,
                kind: 'rocket',
                x: rx,
                y: ry,
                w: 52,
                h: 24,
                vx: -(225 * diffCfg.hazardSpeedMult),
                vy: 0,
                originX: rx,
                originY: ry,
                phase: 0,
                damage: 34,
                active: true,
                lethal: false,
                homing: true,
                telegraphTimer: 1.15,
                label: 'ROCKET',
              });
              p.speechText = 'DEADLINE?!';
            }
            p.speechTimer = 1.4;
            p.expression = 'surprised';
            p.expressionTimer = 1.4;
          } else if (actionRoll < 0.87 && !playerCamping) {
            // 4. Authority Swoop Grab & Pull-back!
            h.active = true;
            h.screenLocked = false;
            h.aiState = 'reacting';
            h.x = p.x + p.w / 2;
            h.y = p.y - this.camY - 20;
            h.targetY = p.y - this.camY - 55;
            h.pose = 'grab';
            h.bannerText = 'DOCUMENTS?!';
            h.timer = 1.35;
            p.grabbedTimer = 0.55;
            p.speechText = 'NOOO!';
            p.speechTimer = 1.6;
            p.expression = 'scared';
            p.expressionTimer = 1.6;
            this.zoomTimer = 0.65;
            sound.playPanic();
          } else {
            // 5. Direct Authority Fist Slam telegraph over player!
            h.active = true;
            h.screenLocked = false;
            h.aiState = 'patrol';
            h.x = p.x + p.w / 2;
            h.y = 75;
            h.pose = 'fist';
            h.bannerText = playerCamping ? 'MOVE!!' : 'SYSTEM SLAM!';
            h.slamState = 'telegraph';
            h.slamTimer = Math.max(0.75, 1.05 / diffCfg.hazardSpeedMult);
            sound.playHandSnap();
            p.expression = 'scared';
            p.expressionTimer = 1.1;
            p.speechText = 'WHOA!';
            p.speechTimer = 1.1;
          }
        }
      }
    }

    // Activate boss when player steps into arena
    if (!this.boss.active && !this.boss.defeated && this.player.x >= this.boss.arenaX + 45) {
      this.boss.active = true;
      this.player.checkpointX = this.boss.arenaX + 24;
      this.player.checkpointY = 415;
      this.player.hasCheckpointSaved = true;
      this.saveActiveRun();
      this.player.speechText = 'Boss Challenge!';
      this.player.speechTimer = 1.8;
      this.fateHand.active = true;
      this.fateHand.screenLocked = false;
      this.fateHand.x = this.boss.arenaX + this.boss.arenaWidth * 0.5;
      this.fateHand.y = -80;
      this.fateHand.pose = 'fist';
      this.fateHand.bannerText = '';
      this.fateHand.slamState = 'idle';
      this.emitHud();
    }

    if (this.boss.active && !this.boss.defeated) {
      this.boss.timer += dt;
      const h = this.fateHand;

      if (h.slamState === 'idle') {
        // Hover & weave overhead in a natural human-like zig-zag tracking arc
        const zigOffsetX = Math.sin(this.elapsedTime * 4.1) * 44;
        const zigOffsetY = Math.cos(this.elapsedTime * 8.2) * 14;
        const targetX = this.player.x + this.player.w / 2 + zigOffsetX;
        h.x += (targetX - h.x) * Math.min(1, dt * 3.8);
        h.y += (85 + zigOffsetY - h.y) * Math.min(1, dt * 5.2);

        this.boss.attackCooldown -= dt;
        if (this.boss.attackCooldown <= 0) {
          h.slamState = 'telegraph';
          h.slamTimer = Math.max(0.55, 0.92 / diffCfg.hazardSpeedMult);
          h.bannerText = 'WATCH OUT!';
        }
      } else if (h.slamState === 'telegraph') {
        h.slamTimer -= dt;
        h.y = 75 + Math.sin(this.elapsedTime * 35) * 4;
        if (h.slamTimer <= 0) {
          h.slamState = 'dropping';
          h.bannerText = '';
        }
      } else if (h.slamState === 'dropping') {
        h.y += 1450 * dt;
        if (h.y >= 385) {
          h.y = 385;
          h.slamState = 'impact';
          h.slamTimer = 0.45;
          sound.playSlamImpact();
          this.shakeMag = 14;
          this.spawnBurst(h.x, 410, 'brick', 12, '#666666');

          // Check player hit by Giant Fist slam
          const px = this.player.x + this.player.w / 2;
          const py = this.player.y + this.player.h / 2;
          if (Math.abs(px - h.x) < 52 && py > 290 && this.player.invulnTimer <= 0) {
            this.damagePlayer(Math.round(20 * diffCfg.damageMult), 'boss_slam');
          }

          // Multi-Phase Authority Boss Attacks!
          this.boss.phase = (this.boss.phase + 1) % 4;
          if (this.boss.phase === 0) {
            // Shockwave ripples across floor left and right
            for (const dir of [-1, 1]) {
              this.hazards.push({
                id: `wave_${Date.now()}_${dir}`,
                kind: 'shockwave',
                x: h.x,
                y: 388,
                w: 42,
                h: 28,
                vx: dir * 240,
                vy: 0,
                originX: h.x,
                originY: 388,
                patrolRange: 480,
                phase: 0,
                damage: 18,
                active: true,
              });
            }
          } else if (this.boss.phase === 1) {
            // Pencil Barrage rain
            for (let k = 0; k < 3; k++) {
              const px = this.boss.arenaX + 60 + Math.random() * (this.boss.arenaWidth - 120);
              this.hazards.push({
                id: `pencil_${Date.now()}_${k}`,
                kind: 'pencil',
                x: px,
                y: -30 - k * 45,
                w: 18,
                h: 46,
                vx: 0,
                vy: 285 + Math.random() * 65,
                originX: px,
                originY: -30,
                phase: 0,
                damage: 18,
                active: true,
              });
            }
          } else if (this.boss.phase === 2) {
            // Paper Leak sheets raining across arena!
            for (let k = 0; k < 2; k++) {
              const lx = this.boss.arenaX + 90 + k * 260 + Math.random() * 80;
              this.hazards.push({
                id: `boss_leak_${Date.now()}_${k}`,
                kind: 'paper_leak',
                x: lx,
                y: -30 - k * 55,
                w: 48,
                h: 40,
                vx: 0,
                vy: 185 + Math.random() * 45,
                originX: lx,
                originY: -30,
                patrolRange: 600,
                phase: k * 1.5,
                damage: 22,
                active: true,
                label: 'PAPER LEAK',
              });
            }
          } else {
            // Falling F-Grade hazards across arena
            for (let k = 0; k < 2; k++) {
              const gx = this.boss.arenaX + 70 + Math.random() * (this.boss.arenaWidth - 140);
              this.hazards.push({
                id: `grade_${Date.now()}_${k}`,
                kind: 'falling_grade',
                x: gx,
                y: -30 - k * 45,
                w: 40,
                h: 42,
                vx: 0,
                vy: 230 + Math.random() * 70,
                originX: gx,
                originY: -30,
                phase: 0,
                damage: 15,
                active: true,
                label: this.levelIndex === 4 ? 'NO!' : 'F-',
              });
            }
          }
        }
      } else if (h.slamState === 'impact') {
        h.slamTimer -= dt;
        if (h.slamTimer <= 0) {
          h.slamState = 'rising';
        }
      } else if (h.slamState === 'rising') {
        h.y -= 520 * dt;
        if (h.y <= 85) {
          h.y = 85;
          h.slamState = 'idle';
          this.boss.attackCooldown = Math.max(0.75, 1.35 / diffCfg.hazardSpeedMult);
        }
      }
    }
  }

  private defeatBoss() {
    this.boss.defeated = true;
    this.boss.active = false;
    this.fateHand.slamState = 'idle';
    this.fateHand.pose = 'thumbs_up';
    this.fateHand.bannerText = 'PASSED!';
    this.fateHand.timer = 2.0;
    this.fateHand.screenLocked = true;
    this.fateHand.x = 0.72;
    this.fateHand.y = 115;

    // Clear transient boss hazards
    this.hazards = this.hazards.filter(
      (h) => h.kind !== 'falling_grade' && h.kind !== 'pencil' && h.kind !== 'shockwave'
    );
    this.score += Math.round(400 * DIFFICULTIES[this.difficulty].scoreMult);
    this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 30);
    this.player.expression = 'celebrating';
    this.player.expressionTimer = 2.2;
    this.player.speechText = 'PASSED!!';
    this.player.speechTimer = 2.2;

    sound.playVictory();
    this.spawnBurst(this.player.x, this.player.y, 'confetti', 28, '#00e5ff');
    this.emitHud();
  }

  private handleLevelGoalReached() {
    if (this.screen !== 'PLAYING') return;
    sound.stopMusic();
    sound.playVictory();
    this.player.expression = 'celebrating';
    this.player.speechText = this.levelIndex >= 10000 ? 'I DID IT!!' : 'LEVEL CLEAR!';
    this.player.speechTimer = 3.0;
    this.score += Math.round(500 * DIFFICULTIES[this.difficulty].scoreMult);

    this.spawnBurst(this.player.x + 20, this.player.y - 20, 'confetti', 40, '#00e5ff');

    const progress = loadProgress();
    const nextUnlock = Math.min(10000, this.levelIndex + 1);
    const completed = {
      ...(progress.completedLevels ?? {}),
      [this.levelIndex]: { score: Math.round(this.score), deaths: this.attemptsCount - 1 },
    };

    saveProgress({
      highestUnlockedLevel: Math.max(progress.highestUnlockedLevel, nextUnlock),
      lastSelectedLevel: nextUnlock,
      activeRun: null,
      completedLevels: completed,
      bestStoryScore: Math.max(progress.bestStoryScore, Math.round(this.score)),
    });

    if (this.levelIndex === 3 || this.theme === 'exams') {
      unlockAchievement('exam_survivor');
    }
    if (this.levelIndex === 4 || this.theme === 'career') {
      unlockAchievement('job_offered');
    }
    if (this.difficulty === 'hard' && (this.levelIndex >= 5 || this.boss.defeated)) {
      unlockAchievement('hard_graduate');
    }

    if (this.levelIndex >= 10000) {
      recordLeaderboardRun({
        mode: 'story',
        difficulty: this.difficulty,
        character: this.character,
        levelReached: 10000,
        score: Math.round(this.score),
        distance: Math.round(this.maxReachedX / 22),
        victory: true,
      });
      this.screen = 'VICTORY';
    } else {
      this.screen = 'LEVEL_CLEAR';
    }
    this.clearInputs();
    this.emitHud();
  }

  private triggerGameOver(reason: string) {
    if (this.failingActive || this.screen === 'GAME_OVER') return;
    this.failingActive = true;
    this.failTimer = 1.45;
    this.pendingDeathReason = reason;
    sound.stopMusic();
    sound.playHandSnap();
    sound.playPanic();
    this.clearInputs();

    // Ensure student is visibly falling normally while Fate Hand performs happy zig-zag fail dance
    const p = this.player;
    p.y = Math.min(p.y, this.camY + 185);
    p.x = Math.max(this.camX + 60, Math.min(this.camX + this.viewWidth - 95, p.x));
    p.vy = 135;
    p.vx = p.facing * 40;
    p.grounded = false;
    p.expression = 'panicked';
    p.expressionTimer = 2.0;
    p.speechText = 'NOOO!!';
    p.speechTimer = 1.4;
    p.isTalking = true;

    this.fateHand.active = true;
    this.fateHand.screenLocked = true;
    this.fateHand.aiState = 'reacting';
    this.fateHand.slamState = 'idle';
    this.fateHand.pose = 'zigzag_happy';
    this.fateHand.bannerText = 'REJECTED! HAHA!';
    this.fateHand.x = 0.62;
    this.fateHand.y = 205;
    this.fateHand.targetY = 205;
    this.fateHand.timer = 2.0;
  }

  private finalizeGameOver() {
    this.failingActive = false;
    this.deathReason = this.pendingDeathReason;
    this.screen = 'GAME_OVER';
    this.gameOverTimer = 0;
    sound.playGameOver();
    this.clearInputs();
    this.saveActiveRun();

    const finalScore = Math.round(this.score);
    const distance = Math.round(this.maxReachedX / 22);
    recordLeaderboardRun({
      mode: this.mode,
      difficulty: this.difficulty,
      character: this.character,
      levelReached: this.levelIndex,
      score: finalScore,
      distance,
      victory: false,
    });
    if (this.mode === 'endless') {
      const prev = loadProgress();
      saveProgress({
        bestEndlessScore: Math.max(prev.bestEndlessScore ?? 0, finalScore),
        bestEndlessDistance: Math.max(prev.bestEndlessDistance ?? 0, distance),
      });
    }
    this.emitHud();
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.kind === 'brick' || p.kind === 'confetti') {
        p.vy += 420 * dt;
      }
    }
  }

  private emitHud() {
    const span = Math.max(1, this.levelLength - 350);
    const progressPct =
      this.mode === 'story'
        ? Math.min(100, Math.max(0, Math.round((this.maxReachedX / span) * 100)))
        : Math.min(100, Math.round(((this.maxReachedX % 1800) / 1800) * 100));

    let checkpointPct: number | undefined;
    if (this.mode === 'story') {
      const cp = this.pickups.find((pk) => pk.kind === 'checkpoint');
      if (cp) {
        checkpointPct = Math.min(92, Math.max(8, Math.round((cp.x / span) * 100)));
      }
    }

    this.onHudUpdate({
      screen: this.screen,
      mode: this.mode,
      difficulty: this.difficulty,
      character: this.character,
      levelIndex: this.levelIndex,
      levelTitle: this.levelTitle,
      levelSubtitle: this.levelSubtitle,
      energy: Math.round(this.player?.energy ?? 100),
      maxEnergy: Math.round(this.player?.maxEnergy ?? 100),
      score: Math.round(this.score),
      coins: this.coins,
      progressPct,
      distanceMeters: Math.round(this.maxReachedX / 22),
      attemptsCount: this.attemptsCount,
      bossActive: this.boss?.active ?? false,
      bossName: this.boss?.name ?? '',
      bossSubtitle: this.boss?.subtitle ?? '',
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 0,
      bossPages: this.boss?.pagesCollected ?? 0,
      bossPagesRequired: this.boss?.pagesRequired ?? 0,
      dashReadyPct: Math.round(Math.max(0, Math.min(100, (1 - (this.player?.dashCooldown ?? 0) / 0.95) * 100))),
      deathReason: this.deathReason,
      muted: sound.isMuted(),
      hasSavedCheckpoint: Boolean(this.player?.hasCheckpointSaved),
      comboCount: this.player?.comboCount ?? 0,
      equippedGadget: this.equippedGadget,
      gadgetCharges: this.gadgetCharges,
      checkpointPct,
      theme: this.theme,
    });
  }

  private render() {
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;

    renderGame(this.ctx, {
      width: this.width,
      height: this.height,
      viewScale: this.viewScale * this.camZoom,
      viewWidth: this.viewWidth / this.camZoom,
      viewHeight: this.viewHeight / this.camZoom,
      camX: this.camX,
      camY: this.camY,
      shakeX,
      shakeY,
      time: this.elapsedTime,
      theme: this.theme,
      screen: this.screen,
      character: this.character,
      player: this.player,
      platforms: this.platforms,
      hazards: this.hazards,
      pickups: this.pickups,
      particles: this.particles,
      fateHand: this.fateHand,
      boss: this.boss,
      isTitleDemo: this.screen === 'TITLE_MENU',
      gameOverTimer: this.gameOverTimer,
    });
  }
}
