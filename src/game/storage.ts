/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CharacterId, Difficulty, GadgetId, GameMode, LeaderboardEntry } from './types';

const STORAGE_KEY_PROGRESS = 'student_life_progress_v3';
const STORAGE_KEY_LEADERBOARD = 'student_life_leaderboard_v3';

export interface ActiveRunState {
  levelIndex: number;
  checkpointX: number;
  checkpointY: number;
  hasCheckpoint: boolean;
  energy: number;
  score: number;
  coins: number;
  attemptsCount: number;
}

export interface SavedProgress {
  highestUnlockedLevel: number; // 1..10000
  lastSelectedLevel?: number;
  activeRun?: ActiveRunState | null;
  completedLevels: Record<number, { score: number; deaths: number }>;
  bestStoryScore: number;
  bestEndlessScore: number;
  bestEndlessDistance: number;
  totalCoins: number;
  unlockedGadgets: GadgetId[];
  equippedGadget: GadgetId | null;
  muted: boolean;
  showTouchControls: boolean;
  lastCharacter: CharacterId;
  lastDifficulty: Difficulty;
  unlockedAchievements: string[];
  chaiDrunkCount?: number;
}

const DEFAULT_PROGRESS: SavedProgress = {
  highestUnlockedLevel: 1,
  lastSelectedLevel: 1,
  activeRun: null,
  completedLevels: {},
  bestStoryScore: 0,
  bestEndlessScore: 0,
  bestEndlessDistance: 0,
  totalCoins: 30, // starter coins so players can test a gadget right away
  unlockedGadgets: [],
  equippedGadget: null,
  muted: false,
  showTouchControls: false,
  lastCharacter: 'aarav',
  lastDifficulty: 'medium',
  unlockedAchievements: ['first_step'],
  chaiDrunkCount: 0,
};

let cachedProgress: SavedProgress | null = null;

function sanitizeActiveRun(
  raw: Partial<ActiveRunState> | null | undefined,
  maxUnlocked: number
): ActiveRunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const levelIndex = Number(raw.levelIndex);
  const checkpointX = Number(raw.checkpointX);
  const checkpointY = Number(raw.checkpointY);
  if (
    !Number.isFinite(levelIndex) ||
    levelIndex < 1 ||
    levelIndex > maxUnlocked ||
    !Number.isFinite(checkpointX) ||
    !Number.isFinite(checkpointY)
  ) {
    return null;
  }
  return {
    levelIndex: Math.floor(levelIndex),
    checkpointX,
    checkpointY,
    hasCheckpoint: Boolean(raw.hasCheckpoint),
    energy: Math.max(25, Math.min(200, Number.isFinite(Number(raw.energy)) ? Number(raw.energy) : 100)),
    score: Math.max(0, Number.isFinite(Number(raw.score)) ? Number(raw.score) : 0),
    coins: Math.max(0, Number.isFinite(Number(raw.coins)) ? Number(raw.coins) : 0),
    attemptsCount: Math.max(1, Math.floor(Number.isFinite(Number(raw.attemptsCount)) ? Number(raw.attemptsCount) : 1)),
  };
}

export function loadProgress(): SavedProgress {
  if (cachedProgress) return cachedProgress;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROGRESS);
    if (!raw) {
      cachedProgress = { ...DEFAULT_PROGRESS };
      return cachedProgress;
    }
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    const highestUnlocked = Math.min(10000, Math.max(1, parsed.highestUnlockedLevel ?? 1));
    const parsedSelected = parsed.lastSelectedLevel ?? highestUnlocked;
    const lastSelectedLevel = Math.min(highestUnlocked, Math.max(1, Math.floor(parsedSelected)));
    cachedProgress = {
      ...DEFAULT_PROGRESS,
      ...parsed,
      highestUnlockedLevel: highestUnlocked,
      lastSelectedLevel,
      activeRun: sanitizeActiveRun(parsed.activeRun, highestUnlocked),
      completedLevels: { ...(parsed.completedLevels ?? {}) },
      totalCoins: Math.max(0, parsed.totalCoins ?? DEFAULT_PROGRESS.totalCoins),
      unlockedGadgets: Array.isArray(parsed.unlockedGadgets) ? parsed.unlockedGadgets : [],
      equippedGadget: parsed.equippedGadget ?? null,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : ['first_step'],
      chaiDrunkCount: Math.max(0, parsed.chaiDrunkCount ?? 0),
    };
    return cachedProgress;
  } catch {
    cachedProgress = { ...DEFAULT_PROGRESS, completedLevels: {} };
    return cachedProgress;
  }
}

export function saveProgress(partial: Partial<SavedProgress>): SavedProgress {
  const current = loadProgress();
  const nextHighest = Math.min(
    10000,
    Math.max(1, partial.highestUnlockedLevel ?? current.highestUnlockedLevel)
  );
  const rawSelected = partial.lastSelectedLevel ?? current.lastSelectedLevel ?? nextHighest;
  const nextSelected = Math.min(nextHighest, Math.max(1, Math.floor(rawSelected)));
  const next: SavedProgress = {
    ...current,
    ...partial,
    highestUnlockedLevel: nextHighest,
    lastSelectedLevel: nextSelected,
  };
  cachedProgress = next;
  try {
    localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('student-life-progress-changed', { detail: next }));
    }
  } catch {
    // ignore
  }
  return next;
}

export function unlockAchievement(achievementId: string): boolean {
  const p = loadProgress();
  if (p.unlockedAchievements.includes(achievementId)) return false;
  const next = [...p.unlockedAchievements, achievementId];
  saveProgress({ unlockedAchievements: next });
  return true;
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LEADERBOARD);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordLeaderboardRun(entry: {
  mode: GameMode;
  difficulty: Difficulty;
  character: CharacterId;
  levelReached: number;
  score: number;
  distance: number;
  victory: boolean;
}): LeaderboardEntry[] {
  if (entry.score <= 0 && entry.distance <= 5) {
    return loadLeaderboard();
  }
  const existing = loadLeaderboard();
  const nextEntry: LeaderboardEntry = {
    ...entry,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  };
  const updated = [...existing, nextEntry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  try {
    localStorage.setItem(STORAGE_KEY_LEADERBOARD, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function clearLeaderboard(): LeaderboardEntry[] {
  try {
    localStorage.removeItem(STORAGE_KEY_LEADERBOARD);
  } catch {
    // ignore
  }
  return [];
}
