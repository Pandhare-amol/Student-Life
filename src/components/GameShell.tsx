/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
  Award,
  Backpack,
  Coins,
  Shield,
  Flag,
} from 'lucide-react';
import { sound } from '../game/audio';
import { StudentLifeEngine } from '../game/engine';
import { clearLeaderboard, loadLeaderboard, loadProgress, saveProgress, unlockAchievement, SavedProgress } from '../game/storage';
import {
  CHARACTERS,
  CharacterId,
  DIFFICULTIES,
  Difficulty,
  GADGETS,
  GadgetId,
  GameMode,
  HudSnapshot,
  LeaderboardEntry,
} from '../game/types';
import {
  INITIAL_ACHIEVEMENTS,
  Achievement,
} from '../game/challenges';
import { StudentPortrait } from './StudentPortrait';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getCloudUser, loadCloudProgress, requestMagicLink, saveCloudProgress, signOutCloud } from '../game/cloudSync';

const WORLD_THEME_LABELS = ['School', 'College', 'Exams', 'Career', 'Success'] as const;
const MILESTONE_LEVELS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 7500, 10000];

function getWorldThemeLabel(worldNum: number): string {
  return WORLD_THEME_LABELS[(Math.max(1, worldNum) - 1) % WORLD_THEME_LABELS.length];
}

export function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StudentLifeEngine | null>(null);

  const initialSaved = loadProgress();
  const [mode, setMode] = useState<GameMode>('story');
  const [difficulty, setDifficulty] = useState<Difficulty>(initialSaved.lastDifficulty);
  const [character, setCharacter] = useState<CharacterId>(initialSaved.lastCharacter);
  const [selectedStartLevel, setSelectedStartLevel] = useState<number>(
    initialSaved.lastSelectedLevel ?? initialSaved.highestUnlockedLevel
  );
  const [unlockedLevel, setUnlockedLevel] = useState<number>(initialSaved.highestUnlockedLevel);
  const [savedRun, setSavedRun] = useState(() => initialSaved.activeRun ?? null);
  const [completedLevels, setCompletedLevels] = useState<Record<number, { score: number; deaths: number }>>(
    () => initialSaved.completedLevels ?? {}
  );
  const [showTouch, setShowTouch] = useState<boolean>(() => {
    if (initialSaved.showTouchControls) return true;
    return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  });
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showGadgets, setShowGadgets] = useState(false);
  const [showLevelBrowser, setShowLevelBrowser] = useState(false);
  const [browserWorld, setBrowserWorld] = useState<number>(1);
  const [jumpInput, setJumpInput] = useState<string>('');
  const [jumpHint, setJumpHint] = useState<string | null>(null);
  const [bootError, setBootError] = useState(false);
  const [totalCoins, setTotalCoins] = useState<number>(initialSaved.totalCoins);
  const [unlockedGadgets, setUnlockedGadgets] = useState<GadgetId[]>(initialSaved.unlockedGadgets);
  const [equippedGadget, setEquippedGadget] = useState<GadgetId | null>(initialSaved.equippedGadget);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [cloudEmail, setCloudEmail] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudAuthPending, setCloudAuthPending] = useState(false);

  const [achievements, setAchievements] = useState<Achievement[]>(() => {
    const saved = loadProgress();
    return INITIAL_ACHIEVEMENTS.map((a) => ({
      ...a,
      unlocked: saved.unlockedAchievements.includes(a.id),
    }));
  });

  const [hud, setHud] = useState<HudSnapshot>({
    screen: 'TITLE_MENU',
    mode: 'story',
    difficulty: initialSaved.lastDifficulty,
    character: initialSaved.lastCharacter,
    levelIndex: 1,
    levelTitle: 'Level 1 · School Life',
    levelSubtitle: 'Homework, Morning Bells & The Pop Quiz',
    energy: CHARACTERS[initialSaved.lastCharacter].maxEnergy,
    maxEnergy: CHARACTERS[initialSaved.lastCharacter].maxEnergy,
    score: 0,
    coins: 0,
    progressPct: 0,
    distanceMeters: 0,
    attemptsCount: 1,
    bossActive: false,
    bossName: '',
    bossSubtitle: '',
    bossHp: 0,
    bossMaxHp: 0,
    bossPages: 0,
    bossPagesRequired: 0,
    dashReadyPct: 100,
    deathReason: '',
    muted: initialSaved.muted,
    comboCount: 0,
    equippedGadget: initialSaved.equippedGadget,
    gadgetCharges: initialSaved.equippedGadget ? 1 : 0,
    checkpointPct: 50,
    hasSavedCheckpoint: false,
    theme: 'school',
  });

  // Mount isolated 60fps simulation engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: StudentLifeEngine;
    try {
      sound.setMuted(initialSaved.muted);
      engine = new StudentLifeEngine(
        canvas,
        (snapshot) => {
          setHud(snapshot);
          if (snapshot.screen === 'TITLE_MENU') {
            const latestProg = loadProgress();
            setUnlockedLevel(latestProg.highestUnlockedLevel);
            setSelectedStartLevel(latestProg.lastSelectedLevel ?? latestProg.highestUnlockedLevel);
            setSavedRun(latestProg.activeRun ?? null);
            setCompletedLevels({ ...latestProg.completedLevels });
            setTotalCoins(latestProg.totalCoins);
          }
          if (snapshot.screen === 'LEVEL_CLEAR' || snapshot.screen === 'VICTORY') {
            const latestProg = loadProgress();
            setUnlockedLevel(latestProg.highestUnlockedLevel);
            setSelectedStartLevel(latestProg.lastSelectedLevel ?? latestProg.highestUnlockedLevel);
            setSavedRun(latestProg.activeRun ?? null);
            setCompletedLevels({ ...latestProg.completedLevels });
            setTotalCoins(latestProg.totalCoins);
            if (snapshot.screen === 'VICTORY' || snapshot.levelIndex >= 10000) {
              unlockAchievement('exam_survivor');
              unlockAchievement('job_offered');
              unlockAchievement('hard_graduate');
            }
            const synced = loadProgress();
            setAchievements(
              INITIAL_ACHIEVEMENTS.map((a) => ({
                ...a,
                unlocked: synced.unlockedAchievements.includes(a.id),
              }))
            );
          }
          if (snapshot.screen === 'GAME_OVER' || snapshot.screen === 'VICTORY') {
            const latestProg = loadProgress();
            setSavedRun(latestProg.activeRun ?? null);
            setTotalCoins(latestProg.totalCoins);
            setLeaderboard(loadLeaderboard());
            setAchievements(
              INITIAL_ACHIEVEMENTS.map((a) => ({
                ...a,
                unlocked: latestProg.unlockedAchievements.includes(a.id),
              }))
            );
          }
        }
      );
      engine.setConfig({
        mode: 'story',
        difficulty: initialSaved.lastDifficulty,
        character: initialSaved.lastCharacter,
      });
      engine.startLoop();
      engineRef.current = engine;
    } catch {
      setBootError(true);
      return;
    }

    const onResize = () => engine.resize();
    const onBlur = () => engine.clearInputs();
    const onVisibilityChange = () => {
      if (document.hidden) {
        engine.clearInputs();
        engine.pauseIfPlaying();
      }
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard listener
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const syncSession = async () => {
      const user = await getCloudUser();
      if (!active) return;
      setCloudEmail(user?.email ?? null);
      if (user) {
        setCloudAuthPending(false);
        window.localStorage.removeItem('student_life_auth_pending');
      }
      if (user) {
        const cloudProgress = await loadCloudProgress();
        if (cloudProgress && active) {
          saveProgress(cloudProgress);
        }
      }
    };
    void syncSession();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email ?? null;
      setCloudEmail(email);
      if (email) {
        setCloudAuthPending(false);
        window.localStorage.removeItem('student_life_auth_pending');
      }
    });
    const onProgressChanged = (event: Event) => {
      const progress = (event as CustomEvent<SavedProgress>).detail;
      if (progress) void saveCloudProgress(progress);
    };
    window.addEventListener('student-life-progress-changed', onProgressChanged);
    return () => {
      active = false;
      data.subscription.unsubscribe();
      window.removeEventListener('student-life-progress-changed', onProgressChanged);
    };
  }, []);

  const handleCloudAccount = async () => {
    if (!isSupabaseConfigured) {
      setJumpHint('Online save is not configured for this build.');
      return;
    }
    setCloudBusy(true);
    try {
      if (cloudEmail) {
        await signOutCloud();
        setCloudEmail(null);
        setJumpHint('Signed out. Offline progress is still available.');
      } else if (cloudAuthPending || window.localStorage.getItem('student_life_auth_pending') === 'true') {
        setJumpHint('Check your email and click the sign-in link. Your local progress is already saved.');
      } else {
        const email = window.prompt('Enter your email for a secure sign-in link:');
        if (email?.trim()) {
          const { error } = await requestMagicLink(email.trim());
          if (!error) {
            setCloudAuthPending(true);
            window.localStorage.setItem('student_life_auth_pending', 'true');
          }
          setJumpHint(error ? 'Could not send the sign-in link.' : 'Check your email once, then return here to finish setup.');
        }
      }
    } finally {
      setCloudBusy(false);
    }
  };

  useEffect(() => {
    const modalOpen = Boolean(
      showLeaderboard ||
        showAchievements ||
        showGadgets ||
        showLevelBrowser
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (hud.screen === 'PLAYING' || hud.screen === 'PAUSED') {
          engine.togglePause();
        }
        return;
      }

      if (e.code === 'Enter' && hud.screen === 'TITLE_MENU') {
        const canResume = Boolean(
          mode === 'story' && savedRun && savedRun.levelIndex === selectedStartLevel && savedRun.hasCheckpoint
        );
        engine.startNewGame(mode === 'story' ? selectedStartLevel : 1, { resumeSaved: canResume });
        return;
      }

      if (e.code === 'Enter' && hud.screen === 'LEVEL_CLEAR') {
        engine.loadNextStoryLevel();
        return;
      }

      engine.handleKey(e.code, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKey(e.code, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    hud.screen,
    mode,
    selectedStartLevel,
    savedRun,
    showLeaderboard,
    showAchievements,
    showGadgets,
    showLevelBrowser,
  ]);

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    engineRef.current?.setConfig({ mode: nextMode });
  };

  const handleDifficultyChange = (nextDiff: Difficulty) => {
    setDifficulty(nextDiff);
    saveProgress({ lastDifficulty: nextDiff });
    engineRef.current?.setConfig({ difficulty: nextDiff });
  };

  const handleCharacterChange = (nextChar: CharacterId) => {
    setCharacter(nextChar);
    saveProgress({ lastCharacter: nextChar });
    engineRef.current?.setConfig({ character: nextChar });
  };

  const toggleMute = () => {
    const nextMuted = !sound.isMuted();
    sound.setMuted(nextMuted);
    saveProgress({ muted: nextMuted });
    if (!nextMuted && hud.screen === 'PLAYING') {
      sound.startMusic();
    }
    setHud((prev) => ({ ...prev, muted: nextMuted }));
  };

  const toggleTouchControls = () => {
    const next = !showTouch;
    setShowTouch(next);
    saveProgress({ showTouchControls: next });
  };

  const startPlay = (resumeSaved = true) => {
    setShowLeaderboard(false);
    setShowAchievements(false);
    setShowGadgets(false);
    setShowLevelBrowser(false);
    const shouldResume = Boolean(
      resumeSaved &&
        mode === 'story' &&
        savedRun &&
        savedRun.levelIndex === selectedStartLevel &&
        savedRun.hasCheckpoint
    );
    engineRef.current?.startNewGame(mode === 'story' ? selectedStartLevel : 1, {
      resumeSaved: shouldResume,
    });
  };

  const handleBuyOrEquipGadget = (id: GadgetId) => {
    const cfg = GADGETS[id];
    const isUnlocked = unlockedGadgets.includes(id);
    if (!isUnlocked) {
      if (totalCoins < cfg.cost) return;
      const nextCoins = totalCoins - cfg.cost;
      const nextUnlocked = [...unlockedGadgets, id];
      saveProgress({
        totalCoins: nextCoins,
        unlockedGadgets: nextUnlocked,
        equippedGadget: id,
      });
      setTotalCoins(nextCoins);
      setUnlockedGadgets(nextUnlocked);
      setEquippedGadget(id);
      sound.playCheckpoint();
    } else {
      const nextEquipped = equippedGadget === id ? null : id;
      saveProgress({ equippedGadget: nextEquipped });
      setEquippedGadget(nextEquipped);
      sound.playCombo(2);
    }
  };

  const energyPct = Math.max(0, Math.min(100, Math.round((hud.energy / Math.max(1, hud.maxEnergy)) * 100)));
  const energyBarColor =
    energyPct > 55 ? '#00e5ff' : energyPct > 28 ? '#f59e0b' : '#ef4444';
  const energyStatusLabel =
    energyPct > 55 ? 'STEADY' : energyPct > 28 ? 'CAUTION' : 'LOW!';

  if (bootError) {
    return (
      <div className="w-screen h-dvh bg-[#d8d8d8] flex items-center justify-center p-6">
        <div className="ink-panel rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
          <h1 className="font-display text-2xl font-extrabold text-[#141414]">
            Canvas Unavailable
          </h1>
          <p className="text-sm text-[#525252]">
            The 2D game canvas could not initialize on this browser. Reload to try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="ink-button w-full bg-[#00e5ff] text-[#141414] font-bold py-2.5 px-4 rounded-xl"
          >
            Reload Game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#d8d8d8]">
      {/* Isolated 60fps Canvas Viewport */}
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* Unobtrusive Comic In-Game HUD */}
      {hud.screen !== 'TITLE_MENU' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-5">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-2 sm:gap-4">
            <div className="flex flex-col gap-1.5 min-w-0">
              {/* Comic Status Block */}
              <div
                className={`flex items-center gap-2.5 bg-[#fafafa]/95 border-[2.5px] rounded-xl px-2.5 py-2 shadow-[3px_3px_0_#141414] ${
                  energyPct <= 28 ? 'border-[#ef4444] animate-critical-pulse' : 'border-[#141414]'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-white border-2 border-[#141414] overflow-hidden flex items-center justify-center shrink-0">
                  <StudentPortrait
                    character={hud.character}
                    size={36}
                    lowEnergy={energyPct <= 30}
                    dead={hud.screen === 'GAME_OVER' || energyPct <= 0}
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-[110px] min-[390px]:min-w-[138px] sm:min-w-[164px]">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold font-mono-tabular leading-none">
                    <span className={energyPct <= 28 ? 'text-[#dc2626]' : 'text-[#141414]'}>
                      ENERGY · {energyStatusLabel}
                    </span>
                    <span className="text-[#141414]">{energyPct}%</span>
                  </div>
                  <div className="w-full h-3 bg-[#e5e5e5] border-2 border-[#141414] rounded-sm overflow-hidden p-[1px]">
                    <div
                      className="h-full rounded-[1px] transition-all duration-100"
                      style={{
                        width: `${energyPct}%`,
                        backgroundColor: energyBarColor,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Unboxed Level & Attempt Line */}
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-extrabold text-[#141414] px-0.5 truncate">
                <span>LEVEL {hud.levelIndex}</span>
                <span aria-hidden="true">·</span>
                <span>WORLD {Math.floor((hud.levelIndex - 1) / 100) + 1}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular shrink-0">ATTEMPT #{hud.attemptsCount}</span>
              </div>

              {/* Comic Mini Level Progress Track */}
              {hud.mode === 'story' && (
                <div className="flex items-center gap-1.5 px-0.5">
                  <div className="relative w-40 sm:w-52 h-2.5 bg-white border-2 border-[#141414] rounded-sm shadow-[1.5px_1.5px_0_#141414]">
                    <div
                      className="h-full bg-[#00e5ff] transition-all duration-100"
                      style={{ width: `${Math.min(100, Math.max(0, hud.progressPct))}%` }}
                    />
                    {/* Checkpoint pin */}
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border-[1.5px] border-[#141414] ${
                        hud.hasSavedCheckpoint ? 'bg-[#00e5ff]' : 'bg-[#e5e5e5]'
                      }`}
                      style={{ left: `${Math.min(92, Math.max(12, hud.checkpointPct ?? 50))}%` }}
                      title="Checkpoint"
                    />
                    {/* Moving student marker */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-sm bg-[#141414] border-2 border-white transition-all duration-100"
                      style={{ left: `${Math.min(98, Math.max(2, hud.progressPct))}%` }}
                    />
                  </div>
                  <Flag className="w-3.5 h-3.5 text-[#141414] shrink-0" />
                </div>
              )}

              {/* Dash Cooldown Gauge + Combo + Gadget Frames */}
              <div className="flex items-center gap-1.5 px-0.5 flex-wrap">
                <div
                  className="inline-flex items-center gap-1.5 bg-[#fafafa] text-[#141414] border-2 border-[#141414] rounded-md px-2 py-0.5 text-[10px] font-extrabold font-mono-tabular shadow-[2px_2px_0_#141414]"
                  title="Focus Dash Cooldown (Shift)"
                >
                  <div className="relative w-4 h-4 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" className="w-4 h-4 -rotate-90">
                      <circle cx="12" cy="12" r="9" fill="none" stroke="#d4d4d4" strokeWidth="3.5" />
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        fill="none"
                        stroke={hud.dashReadyPct >= 100 ? '#00e5ff' : '#f59e0b'}
                        strokeWidth="3.5"
                        strokeDasharray={56.55}
                        strokeDashoffset={56.55 * (1 - Math.min(100, Math.max(0, hud.dashReadyPct)) / 100)}
                        strokeLinecap="round"
                      />
                    </svg>
                    <Zap className="w-2.5 h-2.5 absolute text-[#141414]" />
                  </div>
                  <span>{hud.dashReadyPct >= 100 ? 'DASH READY' : `DASH ${hud.dashReadyPct}%`}</span>
                </div>

                {(hud.comboCount ?? 0) >= 2 && (
                  <span className="inline-flex items-center gap-1 bg-[#00e5ff] text-[#141414] border-2 border-[#141414] rounded-md px-2 py-0.5 text-[10px] font-extrabold font-mono-tabular shadow-[2px_2px_0_#141414]">
                    x{hud.comboCount} {(hud.comboCount ?? 0) >= 3 ? 'LOCKED IN!' : 'STREAK'}
                  </span>
                )}
                {hud.equippedGadget && (
                  <span className="inline-flex items-center gap-1 bg-[#fafafa] text-[#141414] border-2 border-[#141414] rounded-md px-2 py-0.5 text-[10px] font-bold shadow-[2px_2px_0_#141414]">
                    <Shield className="w-3 h-3" />
                    {GADGETS[hud.equippedGadget].name}
                    {hud.equippedGadget !== 'note_umbrella' && (
                      <span className="text-[#525252]">
                        · {(hud.gadgetCharges ?? 0) > 0 ? 'Ready' : 'Used'}
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {/* Boss Challenge Bar */}
            {hud.bossActive && (
              <div className="hidden md:flex flex-col items-center bg-[#fafafa] border-[2.5px] border-[#141414] rounded-xl px-4 py-2 shadow-[3px_3px_0_#141414] max-w-sm">
                <div className="text-xs font-extrabold text-[#141414] tracking-tight">
                  {hud.bossName}
                </div>
                <div className="text-[11px] text-[#525252] mt-0.5 text-center">
                  {hud.bossSubtitle}
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-xs font-mono-tabular font-bold">
                  <span>Keys: {hud.bossPages}/{hud.bossPagesRequired}</span>
                  <span aria-hidden="true">·</span>
                  <span>Dash {hud.dashReadyPct === 100 ? 'Ready' : `${hud.dashReadyPct}%`}</span>
                </div>
              </div>
            )}

            {/* Right Score & Action Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div className="bg-[#fafafa] border-[2.5px] border-[#141414] rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-1.5 shadow-[3px_3px_0_#141414] text-right">
                <div className="text-[10px] sm:text-[11px] font-semibold text-[#525252] leading-none">
                  {hud.mode === 'story' ? `${hud.progressPct}%` : `${hud.distanceMeters}m`}
                  {' · '}
                  {hud.coins}c
                </div>
                <div className="text-sm sm:text-lg font-extrabold font-mono-tabular text-[#141414] leading-tight mt-0.5">
                  {hud.score.toLocaleString()}
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleTouchControls}
                  title="Toggle Touch Controls"
                  aria-label="Toggle Touch Controls"
                  className={`ink-button w-10 h-10 rounded-lg flex items-center justify-center ${
                    showTouch ? 'bg-[#00e5ff] text-[#141414]' : 'bg-[#fafafa] text-[#141414]'
                  }`}
                >
                  <Gamepad2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  title={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
                  aria-label={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
                  className="ink-button w-10 h-10 rounded-lg bg-[#fafafa] text-[#141414] flex items-center justify-center"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  title="Pause Game (Esc)"
                  aria-label="Pause Game"
                  className="ink-button w-10 h-10 rounded-lg bg-[#fafafa] text-[#141414] flex items-center justify-center"
                >
                  {hud.screen === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Boss indicator */}
          {hud.bossActive && (
            <div className="md:hidden self-center bg-[#fafafa] border-2 border-[#141414] rounded-lg px-3 py-1 shadow-[2px_2px_0_#141414] text-xs font-bold">
              {hud.bossName} · Keys {hud.bossPages}/{hud.bossPagesRequired}
            </div>
          )}

          {/* Bottom Touch Controls */}
          {showTouch && hud.screen === 'PLAYING' && (
            <div
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-auto flex items-end justify-between pb-1 touch-none select-none"
            >
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  aria-label="Move Left"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    engineRef.current?.setTouchInput('left', true);
                  }}
                  onPointerUp={() => engineRef.current?.setTouchInput('left', false)}
                  onPointerCancel={() => engineRef.current?.setTouchInput('left', false)}
                  onLostPointerCapture={() => engineRef.current?.setTouchInput('left', false)}
                  className="ink-button w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#fafafa]/95 flex items-center justify-center active:bg-[#d4d4d4] touch-none"
                >
                  <ArrowLeft className="w-6 h-6 text-[#141414]" />
                </button>
                <button
                  type="button"
                  aria-label="Move Right"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    engineRef.current?.setTouchInput('right', true);
                  }}
                  onPointerUp={() => engineRef.current?.setTouchInput('right', false)}
                  onPointerCancel={() => engineRef.current?.setTouchInput('right', false)}
                  onLostPointerCapture={() => engineRef.current?.setTouchInput('right', false)}
                  className="ink-button w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#fafafa]/95 flex items-center justify-center active:bg-[#d4d4d4] touch-none"
                >
                  <ArrowRight className="w-6 h-6 text-[#141414]" />
                </button>
              </div>

              <div className="flex items-center gap-2 sm:gap-2.5">
                <button
                  type="button"
                  aria-label="Fast-Fall Stomp Dive"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    engineRef.current?.setTouchInput('down', true);
                  }}
                  onPointerUp={() => engineRef.current?.setTouchInput('down', false)}
                  onPointerCancel={() => engineRef.current?.setTouchInput('down', false)}
                  onLostPointerCapture={() => engineRef.current?.setTouchInput('down', false)}
                  className="ink-button w-14 h-14 rounded-2xl bg-[#fafafa]/95 flex items-center justify-center active:bg-[#d4d4d4] touch-none"
                >
                  <ArrowDown className="w-6 h-6 text-[#141414]" />
                </button>
                <button
                  type="button"
                  aria-label="Focus Dash"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    engineRef.current?.setTouchInput('dash', true);
                  }}
                  className={`ink-button relative w-14 h-14 rounded-2xl flex items-center justify-center touch-none ${
                    hud.dashReadyPct === 100
                      ? 'bg-[#fafafa]/95 text-[#141414]'
                      : 'bg-[#d4d4d4]/85 text-[#737373]'
                  }`}
                >
                  <svg viewBox="0 0 40 40" className="w-11 h-11 -rotate-90 pointer-events-none">
                    <circle cx="20" cy="20" r="16" fill="none" stroke="#d4d4d4" strokeWidth="3.5" />
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke={hud.dashReadyPct >= 100 ? '#00e5ff' : '#f59e0b'}
                      strokeWidth="3.5"
                      strokeDasharray={100.53}
                      strokeDashoffset={100.53 * (1 - Math.min(100, Math.max(0, hud.dashReadyPct)) / 100)}
                      strokeLinecap="round"
                    />
                  </svg>
                  <Zap className="w-5 h-5 absolute" />
                </button>
                <button
                  type="button"
                  aria-label="Jump"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    engineRef.current?.setTouchInput('jump', true);
                  }}
                  onPointerUp={() => engineRef.current?.setTouchInput('jump', false)}
                  onPointerCancel={() => engineRef.current?.setTouchInput('jump', false)}
                  onLostPointerCapture={() => engineRef.current?.setTouchInput('jump', false)}
                  className="ink-button w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-2xl bg-[#00e5ff] flex items-center justify-center touch-none"
                >
                  <ArrowUp className="w-7 h-7 text-[#141414]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TITLE SCREEN OVERLAY */}
      {hud.screen === 'TITLE_MENU' && (
        <div className="absolute inset-0 flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-8 pointer-events-none">
          {/* Clean Top Bar */}
          <div className="flex items-center justify-between gap-3 pointer-events-auto shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#141414]">
              <span>STUDENT LIFE</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#525252]">
                World {Math.floor((selectedStartLevel - 1) / 100) + 1} · Level {selectedStartLevel}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 ml-auto flex-wrap">
              <PWAInstallButton />
              {isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={() => void handleCloudAccount()}
                  disabled={cloudBusy}
                  className="ink-button bg-[#fafafa] text-[#141414] min-h-10 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap"
                >
                  {cloudBusy ? 'Connecting…' : cloudEmail ? 'Cloud Save ✓' : cloudAuthPending ? 'Check Email' : 'Create Account'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const latest = loadProgress();
                  setTotalCoins(latest.totalCoins);
                  setUnlockedGadgets(latest.unlockedGadgets);
                  setEquippedGadget(latest.equippedGadget);
                  setShowGadgets(true);
                }}
                className="ink-button bg-[#00e5ff] text-[#141414] min-h-10 px-3 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap font-mono-tabular"
              >
                <Backpack className="w-4 h-4" />
                Shop · {totalCoins}c
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeaderboard(loadLeaderboard());
                  setShowLeaderboard(true);
                }}
                className="ink-button bg-[#fafafa] text-[#141414] min-h-10 px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trophy className="w-4 h-4" />
                Ranks
              </button>
              <button
                type="button"
                onClick={() => {
                  const synced = loadProgress();
                  setAchievements(
                    INITIAL_ACHIEVEMENTS.map((a) => ({
                      ...a,
                      unlocked: synced.unlockedAchievements.includes(a.id),
                    }))
                  );
                  setShowAchievements(true);
                }}
                className="ink-button bg-[#fafafa] text-[#141414] min-h-10 px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Award className="w-4 h-4" />
                Badges
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
                className="ink-button bg-[#fafafa] text-[#141414] w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Main Left/Center Title & Setup Card (compact width keeps live character preview & Fate Hand visible) */}
          <div className="my-auto max-w-[490px] w-full pointer-events-auto max-h-[calc(100dvh-120px)] overflow-y-auto pr-1">
            <div className="mb-3 sm:mb-4">
              <svg
                viewBox="0 0 540 105"
                className="w-full max-w-[440px] h-auto drop-shadow-[3px_3px_0_#141414]"
                aria-label="Student Life"
              >
                <rect x="4" y="6" width="528" height="62" rx="8" fill="#141414" />
                <text
                  x="268"
                  y="49"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontFamily="Bricolage Grotesque, sans-serif"
                  fontWeight="800"
                  fontSize="40"
                  letterSpacing="2"
                >
                  STUDENT LIFE
                </text>
                <rect x="34" y="68" width="340" height="31" rx="6" fill="#00e5ff" stroke="#141414" strokeWidth="3" />
                <text
                  x="204"
                  y="89"
                  textAnchor="middle"
                  fill="#141414"
                  fontFamily="Bricolage Grotesque, sans-serif"
                  fontWeight="800"
                  fontSize="16"
                  letterSpacing="0.8"
                >
                  10,000 LEVELS · 100 WORLDS SURVIVAL
                </text>
              </svg>
            </div>

            <div className="ink-panel rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-xs font-bold text-[#525252] mb-1.5">Game Mode</div>
                  <div className="grid grid-cols-2 gap-1 bg-[#e5e5e5] p-1 rounded-xl border-2 border-[#141414]">
                    <button
                      type="button"
                      onClick={() => handleModeChange('story')}
                      className={`min-h-9 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        mode === 'story' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-white/60'
                      }`}
                    >
                      10,000 Levels
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeChange('endless')}
                      className={`min-h-9 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        mode === 'endless' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-white/60'
                      }`}
                    >
                      Endless
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-[#525252] mb-1.5">Difficulty</div>
                  <div className="grid grid-cols-3 gap-1 bg-[#e5e5e5] p-1 rounded-xl border-2 border-[#141414]">
                    {(Object.keys(DIFFICULTIES) as Difficulty[]).map((diffKey) => (
                      <button
                        key={diffKey}
                        type="button"
                        onClick={() => handleDifficultyChange(diffKey)}
                        className={`min-h-9 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                          difficulty === diffKey
                            ? 'bg-[#141414] text-white'
                            : 'text-[#141414] hover:bg-white/60'
                        }`}
                      >
                        {DIFFICULTIES[diffKey].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-[#525252]">Choose Student</span>
                  <span className="text-[11px] font-semibold text-[#525252] truncate">
                    {CHARACTERS[character].perk}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(CHARACTERS) as CharacterId[]).map((charKey) => {
                    const c = CHARACTERS[charKey];
                    const selected = character === charKey;
                    const spdPct = Math.min(100, Math.max(25, Math.round(((c.moveSpeed - 240) / 135) * 100)));
                    const nrgPct = Math.min(100, Math.max(25, Math.round((c.maxEnergy / 125) * 100)));
                    const magPct = Math.min(100, Math.max(25, Math.round((c.coinMagnet / 105) * 100)));
                    return (
                      <button
                        key={charKey}
                        type="button"
                        onClick={() => handleCharacterChange(charKey)}
                        className={`text-left p-2.5 rounded-xl border-2 transition-all flex flex-col gap-2 ${
                          selected
                            ? 'bg-[#00e5ff]/20 border-[#141414] shadow-[2px_2px_0_#141414]'
                            : 'bg-white border-[#d4d4d4] hover:border-[#141414]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-10 h-10 rounded-lg bg-white border-2 border-[#141414] flex items-center justify-center shrink-0 overflow-hidden">
                            <StudentPortrait character={charKey} size={36} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#141414] truncate">{c.name}</div>
                            <div className="text-[10px] font-medium text-[#525252] truncate">{c.role}</div>
                          </div>
                        </div>
                        <div className="space-y-1 text-[10px] font-mono-tabular font-bold text-[#525252]">
                          <div className="flex items-center gap-1.5">
                            <span className="w-6">SPD</span>
                            <div className="flex-1 h-1.5 bg-[#e5e5e5] border border-[#141414] rounded-xs overflow-hidden">
                              <div className="h-full bg-[#141414]" style={{ width: `${spdPct}%` }} />
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-6">NRG</span>
                            <div className="flex-1 h-1.5 bg-[#e5e5e5] border border-[#141414] rounded-xs overflow-hidden">
                              <div className="h-full bg-[#00e5ff]" style={{ width: `${nrgPct}%` }} />
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-6">MAG</span>
                            <div className="flex-1 h-1.5 bg-[#e5e5e5] border border-[#141414] rounded-xs overflow-hidden">
                              <div className="h-full bg-[#f59e0b]" style={{ width: `${magPct}%` }} />
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 10,000 Level & World Selector Section */}
              {mode === 'story' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#525252]">
                    <span>Select Stage</span>
                    <span className="font-mono-tabular">Unlocked #{unlockedLevel} / 10,000</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const latest = loadProgress();
                      setUnlockedLevel(latest.highestUnlockedLevel);
                      setCompletedLevels({ ...latest.completedLevels });
                      setBrowserWorld(Math.floor((selectedStartLevel - 1) / 100) + 1);
                      setShowLevelBrowser(true);
                    }}
                    className="ink-button w-full bg-white text-[#141414] min-h-11 py-2.5 px-3.5 rounded-xl text-xs font-extrabold flex items-center justify-between hover:bg-[#f5f5f5]"
                  >
                    <span>
                      Level {selectedStartLevel} · World {Math.floor((selectedStartLevel - 1) / 100) + 1} (
                      {getWorldThemeLabel(Math.floor((selectedStartLevel - 1) / 100) + 1)})
                    </span>
                    <span className="text-[#0891b2] font-bold">Browse 10,000 →</span>
                  </button>
                </div>
              )}

              <div className="space-y-2 pt-0.5">
                {mode === 'story' &&
                savedRun &&
                savedRun.levelIndex === selectedStartLevel &&
                savedRun.hasCheckpoint ? (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => startPlay(true)}
                      className="ink-button w-full min-h-12 bg-[#00e5ff] text-[#141414] font-display font-extrabold text-base py-3 px-5 rounded-xl flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      Continue Level {selectedStartLevel} (Saved)
                    </button>
                    <button
                      type="button"
                      onClick={() => startPlay(false)}
                      className="w-full text-xs font-bold text-[#0891b2] hover:text-[#141414] underline py-1"
                    >
                      Restart Level {selectedStartLevel} from Beginning
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startPlay(false)}
                    className="ink-button w-full min-h-12 bg-[#00e5ff] text-[#141414] font-display font-extrabold text-base py-3 px-5 rounded-xl flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    {mode === 'story' ? `Start Level ${selectedStartLevel}` : 'Start Endless Run'}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 w-full">
            <div className="text-[11px] sm:text-xs font-semibold text-[#262626] bg-white/90 border-2 border-[#141414] rounded-lg px-3 py-1.5 shadow-[2px_2px_0_#141414] min-w-0 truncate">
              A/D or Arrows Move · Space/W Jump · S/Down Dive · Shift Dash · Esc Pause
            </div>
            <div className="text-[11px] font-mono-tabular font-bold text-[#525252] bg-white/90 border-2 border-[#141414] rounded-lg px-2.5 py-1.5 shadow-[2px_2px_0_#141414] shrink-0">
              v1.0.0
            </div>
          </div>
        </div>
      )}

      {/* WORLD & LEVEL BROWSER MODAL (1 - 10,000) */}
      {showLevelBrowser && (() => {
        const nextUnlockedBoss =
          MILESTONE_LEVELS.find((m) => m > selectedStartLevel && m <= unlockedLevel) ??
          [...MILESTONE_LEVELS].reverse().find((m) => m <= unlockedLevel);
        const upcomingBoss = MILESTONE_LEVELS.find((m) => m > unlockedLevel);
        const handleQuickJump = () => {
          const parsed = parseInt(jumpInput, 10);
          if (Number.isNaN(parsed)) return;
          const clamped = Math.max(1, Math.min(10000, parsed));
          setBrowserWorld(Math.floor((clamped - 1) / 100) + 1);
          if (clamped <= unlockedLevel) {
            setSelectedStartLevel(clamped);
            saveProgress({ lastSelectedLevel: clamped });
            setJumpHint(null);
          } else {
            setJumpHint(`Level #${clamped} is locked (unlocked up to #${unlockedLevel}).`);
          }
        };

        return (
          <div className="absolute inset-0 bg-black/55 flex items-center justify-center p-4 z-40">
            <div className="ink-panel animate-modal-in rounded-2xl p-5 sm:p-6 max-w-2xl w-full space-y-3 bg-white max-h-[85dvh] flex flex-col">
              <div className="flex items-center justify-between shrink-0 gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#141414]">
                    World & Level Browser (1 - 10,000)
                  </h2>
                  <p className="text-xs text-[#525252]">
                    World {browserWorld} ({getWorldThemeLabel(browserWorld)}) · Unlocked up to #{unlockedLevel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setJumpHint(null);
                    setShowLevelBrowser(false);
                  }}
                  className="ink-button bg-white text-[#141414] px-3 py-1.5 rounded-xl text-xs font-bold shrink-0"
                >
                  Close
                </button>
              </div>

              {/* Quick Jump Input Bar */}
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={jumpInput}
                  onChange={(e) => {
                    setJumpInput(e.target.value);
                    setJumpHint(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleQuickJump();
                    }
                  }}
                  placeholder={`Jump to Level # (1-${unlockedLevel})`}
                  className="w-48 sm:w-56 px-2.5 py-1.5 rounded-lg border-2 border-[#141414] text-xs font-mono-tabular font-bold bg-[#fafafa] text-[#141414] focus:outline-none focus:bg-white"
                />
                <button
                  type="button"
                  onClick={handleQuickJump}
                  className="ink-button bg-[#00e5ff] text-[#141414] px-3 py-1.5 rounded-lg text-xs font-extrabold"
                >
                  Go
                </button>
                {jumpHint && (
                  <span className="text-[11px] font-bold text-[#ef4444]">{jumpHint}</span>
                )}
              </div>

              {/* World Selector Tabs (1 to 100) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 shrink-0 border-b-2 border-[#141414]">
                {Array.from({ length: 100 }, (_, i) => i + 1).map((w) => {
                  const worldStart = (w - 1) * 100 + 1;
                  const isAvailable = worldStart <= unlockedLevel || w === 1;
                  const isSelected = browserWorld === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setBrowserWorld(w)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border-2 transition-all ${
                        isSelected
                          ? 'bg-[#141414] text-white border-[#141414]'
                          : isAvailable
                          ? 'bg-white text-[#141414] border-[#141414] hover:bg-[#e5e5e5]'
                          : 'bg-[#e5e5e5] text-[#8a8a8a] border-[#bdbdbd]'
                      }`}
                    >
                      W{w} · {getWorldThemeLabel(w)}
                    </button>
                  );
                })}
              </div>

              {/* Level Grid for Selected World (1 to 100) */}
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 overflow-y-auto p-1.5 flex-1 border-2 border-[#141414] rounded-xl bg-[#fafafa]">
                {Array.from({ length: 100 }, (_, i) => {
                  const lvlNum = (browserWorld - 1) * 100 + i + 1;
                  const isUnlocked = lvlNum <= unlockedLevel;
                  const isSelected = selectedStartLevel === lvlNum;
                  const isMilestone = MILESTONE_LEVELS.includes(lvlNum);
                  const progressData = completedLevels[lvlNum];

                  return (
                    <button
                      key={lvlNum}
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => {
                        setSelectedStartLevel(lvlNum);
                        saveProgress({ lastSelectedLevel: lvlNum });
                        setJumpHint(null);
                        setShowLevelBrowser(false);
                      }}
                      className={`aspect-square rounded-lg border-2 text-[11px] font-bold flex flex-col items-center justify-center p-0.5 transition-all ${
                        isSelected
                          ? 'bg-[#00e5ff] text-[#141414] border-[#141414] shadow-[2px_2px_0_#141414] scale-105 z-10'
                          : isUnlocked
                          ? progressData
                            ? 'bg-[#e0f2fe] text-[#0369a1] border-[#141414]'
                            : 'bg-white text-[#141414] border-[#141414] hover:bg-[#e5e5e5]'
                          : 'bg-[#e5e5e5] text-[#9ca3af] border-[#d1d5db] cursor-not-allowed'
                      }`}
                      title={`Level ${lvlNum}${isMilestone ? ' (Boss Milestone)' : ''}`}
                    >
                      <span className="font-mono-tabular leading-none">{lvlNum}</span>
                      {isMilestone && <span className="text-[9px] text-[#ef4444] leading-none mt-0.5" title="Boss Milestone">★</span>}
                      {progressData && <span className="text-[8px] text-[#0891b2] leading-none mt-0.5">✓</span>}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-xs text-[#525252] shrink-0 pt-1 flex-wrap gap-2">
                <span>Selected: #{selectedStartLevel}{upcomingBoss ? ` · Next Boss Goal: #${upcomingBoss}` : ''}</span>
                <div className="flex items-center gap-3">
                  {nextUnlockedBoss && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStartLevel(nextUnlockedBoss);
                        saveProgress({ lastSelectedLevel: nextUnlockedBoss });
                        setBrowserWorld(Math.floor((nextUnlockedBoss - 1) / 100) + 1);
                        setJumpHint(null);
                      }}
                      className="text-xs font-extrabold text-[#ef4444] underline"
                    >
                      Next Boss ★ (#{nextUnlockedBoss})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStartLevel(unlockedLevel);
                      saveProgress({ lastSelectedLevel: unlockedLevel });
                      setBrowserWorld(Math.floor((unlockedLevel - 1) / 100) + 1);
                      setJumpHint(null);
                    }}
                    className="text-xs font-bold text-[#0891b2] underline"
                  >
                    Jump to Highest Unlocked (#{unlockedLevel})
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PAUSE MODAL */}
      {hud.screen === 'PAUSED' && (
        <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-4 z-20">
          <div className="ink-panel animate-modal-in rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
            <h2 className="font-display text-2xl font-extrabold text-[#141414]">Game Paused</h2>
            <p className="text-sm text-[#525252]">
              {hud.levelTitle} · Score {hud.score.toLocaleString()}
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="ink-button bg-[#00e5ff] text-[#141414] font-bold py-2.5 px-4 rounded-xl"
              >
                Resume Journey
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame(hud.mode === 'story' ? hud.levelIndex : 1)}
                className="ink-button bg-white text-[#141414] font-bold py-2.5 px-4 rounded-xl"
              >
                Restart Stage
              </button>
              {hud.mode === 'story' && hud.attemptsCount >= 2 && hud.levelIndex < 10000 && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.skipStuckLevel()}
                  className="ink-button bg-white text-[#0891b2] font-bold py-2.5 px-4 rounded-xl"
                >
                  Skip to Level {hud.levelIndex + 1}
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="ink-button bg-[#e5e5e5] text-[#141414] font-bold py-2.5 px-4 rounded-xl"
              >
                Title Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXAM MARKSHEET / REPORT CARD LEVEL CLEAR MODAL */}
      {hud.screen === 'LEVEL_CLEAR' && (() => {
        const grade = hud.attemptsCount === 1 ? 'S' : hud.attemptsCount <= 2 ? 'A+' : 'B';
        return (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-4">
            <div className="ink-panel ruled-notebook animate-modal-in rounded-2xl p-5 sm:p-6 pl-9 sm:pl-10 max-w-md w-full space-y-4 relative overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono-tabular font-bold text-[#525252]">
                    REPORT CARD · LEVEL {hud.levelIndex}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#141414] leading-tight mt-0.5">
                    {hud.levelTitle}
                  </h2>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <div className="animate-stamp-in border-[3px] border-[#0891b2] bg-white/90 text-[#0891b2] font-display font-extrabold text-xs px-2.5 py-0.5 rounded-md tracking-wider">
                    PASSED!
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-white/95 border-2 border-[#141414] rounded-xl p-3">
                <div className="w-14 h-14 rounded-xl bg-[#00e5ff] border-2 border-[#141414] flex flex-col items-center justify-center shrink-0 shadow-[2px_2px_0_#141414]">
                  <span className="text-[10px] font-bold text-[#141414] leading-none">GRADE</span>
                  <span className="font-display text-2xl font-extrabold text-[#141414] leading-none mt-0.5">
                    {grade}
                  </span>
                </div>
                <div className="flex-1 text-xs font-mono-tabular space-y-1.5">
                  <div className="flex items-center justify-between border-b border-dashed border-[#d4d4d4] pb-1">
                    <span className="text-[#525252] font-semibold">Total Score</span>
                    <span className="font-extrabold text-[#141414]">{hud.score.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-dashed border-[#d4d4d4] pb-1">
                    <span className="text-[#525252] font-semibold">Knowledge Coins</span>
                    <span className="font-extrabold text-[#141414]">{hud.coins}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#525252] font-semibold">Attempts Taken</span>
                    <span className="font-extrabold text-[#141414]">#{hud.attemptsCount}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => engineRef.current?.loadNextStoryLevel()}
                  className="ink-button flex-1 min-h-11 bg-[#00e5ff] text-[#141414] font-extrabold py-2.5 px-4 rounded-xl whitespace-nowrap"
                >
                  Next: Level {hud.levelIndex + 1}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.startNewGame(hud.levelIndex)}
                  className="ink-button min-h-11 bg-white text-[#141414] font-bold py-2.5 px-4 rounded-xl whitespace-nowrap"
                >
                  Replay
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="ink-button min-h-11 bg-white text-[#141414] font-bold py-2.5 px-4 rounded-xl whitespace-nowrap"
                >
                  Menu
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* FINAL VICTORY MODAL */}
      {hud.screen === 'VICTORY' && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center p-4">
          <div className="ink-panel animate-modal-in rounded-2xl p-6 sm:p-7 max-w-md w-full text-center space-y-4 bg-white">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#00e5ff] border-[2.5px] border-[#141414] flex items-center justify-center">
              <Trophy className="w-7 h-7 text-[#141414]" />
            </div>
            <h2 className="font-display text-3xl font-extrabold text-[#141414]">
              10,000 Levels Conquered!
            </h2>
            <p className="text-sm text-[#525252]">
              You survived all 100 worlds, dodged The Hand, and reached the ultimate success!
            </p>
            <div className="bg-[#f0f0f0] border-2 border-[#141414] rounded-xl p-3 flex items-center justify-around font-mono-tabular">
              <div>
                <div className="text-[11px] text-[#525252]">FINAL SCORE</div>
                <div className="text-xl font-extrabold text-[#141414]">{hud.score.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#525252]">KNOWLEDGE</div>
                <div className="text-xl font-extrabold text-[#141414]">{hud.coins}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#525252]">ATTEMPTS</div>
                <div className="text-xl font-extrabold text-[#141414]">{hud.attemptsCount}</div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame(1)}
                className="ink-button flex-1 bg-[#00e5ff] text-[#141414] font-extrabold py-3 px-4 rounded-xl flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="ink-button bg-white text-[#141414] font-bold py-3 px-4 rounded-xl"
              >
                Title Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL (Slim top banner keeps center Spotlight & Scream unobstructed) */}
      {hud.screen === 'GAME_OVER' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between items-center pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] px-4 sm:p-5">
          <div className="pointer-events-auto ink-panel animate-modal-in rounded-2xl px-4 py-2.5 max-w-sm w-full text-center space-y-1 bg-white/95">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#141414] leading-tight">
              Burned Out!
            </h2>
            <p className="text-xs text-[#525252] leading-snug">{hud.deathReason}</p>
            <div className="text-[11px] font-mono-tabular font-bold text-[#141414]">
              Score {hud.score.toLocaleString()} · {hud.distanceMeters}m · Lv {hud.levelIndex}
            </div>
          </div>

          <div className="pointer-events-auto animate-modal-in flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mb-2">
            {hud.hasSavedCheckpoint && (
              <button
                type="button"
                onClick={() => engineRef.current?.respawnAtSavedCheckpoint(false)}
                className="ink-button bg-[#00e5ff] text-[#141414] font-extrabold py-3 px-5 rounded-xl flex items-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                From Saved
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.retryCurrentStage()}
              className={`ink-button ${
                hud.hasSavedCheckpoint ? 'bg-white' : 'bg-[#00e5ff]'
              } text-[#141414] font-extrabold py-3 px-5 rounded-xl flex items-center gap-2 whitespace-nowrap`}
            >
              <RotateCcw className="w-4 h-4" />
              {hud.mode === 'story' && hud.levelIndex > 1 ? `Retry Lv ${hud.levelIndex}` : 'Try Again'}
            </button>
            {hud.mode === 'story' && (
              <button
                type="button"
                onClick={() =>
                  hud.hasSavedCheckpoint
                    ? engineRef.current?.respawnAtSavedCheckpoint(true)
                    : engineRef.current?.retryCurrentStage({ bonusShield: true })
                }
                className="ink-button bg-white text-[#0891b2] font-extrabold py-3 px-4 rounded-xl flex items-center gap-1.5 whitespace-nowrap"
              >
                <Shield className="w-4 h-4" />
                Retry + Shield
              </button>
            )}
            {hud.mode === 'story' && hud.attemptsCount >= 2 && hud.levelIndex < 10000 && (
              <button
                type="button"
                onClick={() => engineRef.current?.skipStuckLevel()}
                className="ink-button bg-white text-[#141414] font-extrabold py-3 px-4 rounded-xl whitespace-nowrap"
              >
                Skip to Lv {hud.levelIndex + 1}
              </button>
            )}
            {hud.mode === 'story' && hud.levelIndex > 1 && (
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame(1)}
                className="ink-button bg-white text-[#141414] font-bold py-3 px-4 rounded-xl whitespace-nowrap"
              >
                From 1st Level
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.returnToTitle()}
              className="ink-button bg-[#fafafa] text-[#141414] font-bold py-3 px-5 rounded-xl whitespace-nowrap"
            >
              Title Menu
            </button>
          </div>
        </div>
      )}

      {/* LEADERBOARD MODAL */}
      {showLeaderboard && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center p-4 z-30">
          <div className="ink-panel animate-modal-in rounded-2xl p-5 sm:p-6 max-w-lg w-full space-y-4 bg-white">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-[#141414]">
                Top Survival Runs
              </h2>
              <button
                type="button"
                onClick={() => setShowLeaderboard(false)}
                className="ink-button bg-white text-[#141414] px-3 py-1 rounded-lg text-xs font-bold"
              >
                Close
              </button>
            </div>

            {leaderboard.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#525252]">
                No runs recorded yet. Complete a run in Story or Endless mode to post your score!
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-[#e5e5e5] border-2 border-[#141414] rounded-xl bg-white">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-tabular font-bold w-5 text-[#525252]">
                        #{idx + 1}
                      </span>
                      <StudentPortrait character={entry.character} size={28} />
                      <div className="min-w-0">
                        <div className="font-bold text-[#141414] truncate">
                          {CHARACTERS[entry.character].name} ·{' '}
                          {entry.mode === 'story' ? `Level ${entry.levelReached}` : 'Endless'}
                        </div>
                        <div className="text-[#525252]">
                          {DIFFICULTIES[entry.difficulty].label} · {entry.distance}m · {entry.date}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 pl-2">
                      <div className="font-mono-tabular font-extrabold text-sm text-[#141414]">
                        {entry.score.toLocaleString()}
                      </div>
                      {entry.victory && (
                        <div className="text-[10px] font-bold text-[#0891b2]">CONQUERED</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {leaderboard.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setLeaderboard(clearLeaderboard())}
                  className="text-xs font-semibold text-[#525252] hover:text-[#141414] underline"
                >
                  Clear Records
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACHIEVEMENTS MODAL */}
      {showAchievements && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center p-4 z-30">
          <div className="ink-panel animate-modal-in rounded-2xl p-5 sm:p-6 max-w-lg w-full space-y-4 bg-white">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-[#141414]">
                Student Achievements
              </h2>
              <button
                type="button"
                onClick={() => setShowAchievements(false)}
                className="ink-button bg-white text-[#141414] px-3 py-1 rounded-lg text-xs font-bold"
              >
                Close
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[#e5e5e5] border-2 border-[#141414] rounded-xl bg-white">
              {achievements.map((ach) => (
                <div key={ach.id} className="flex items-center justify-between px-3.5 py-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-xl border-2 border-[#141414] flex items-center justify-center ${
                        ach.unlocked ? 'bg-[#00e5ff]' : 'bg-[#e5e5e5]'
                      }`}
                    >
                      <Award className={`w-4 h-4 ${ach.unlocked ? 'text-[#141414]' : 'text-[#737373]'}`} />
                    </div>
                    <div>
                      <div className="font-extrabold text-[#141414]">{ach.title}</div>
                      <div className="text-[#525252]">{ach.description}</div>
                    </div>
                  </div>
                  <div>
                    {ach.unlocked ? (
                      <span className="bg-[#00e5ff]/25 border-2 border-[#141414] px-2 py-1 rounded-lg font-bold text-[#0891b2]">
                        Unlocked
                      </span>
                    ) : (
                      <span className="text-[#737373] font-semibold">Locked</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STUDENT GADGETS SHOP MODAL */}
      {showGadgets && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center p-4 z-30">
          <div className="ink-panel animate-modal-in rounded-2xl p-5 sm:p-6 max-w-lg w-full space-y-4 bg-white">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#141414]">
                  Student Survival Gadgets
                </h2>
                <p className="text-xs text-[#525252]">
                  Spend Knowledge Coins earned in levels. Equip 1 gadget per run.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 bg-[#00e5ff]/25 border-2 border-[#141414] px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-extrabold text-[#141414]">
                  <Coins className="w-3.5 h-3.5" />
                  {totalCoins}
                </span>
                <button
                  type="button"
                  onClick={() => setShowGadgets(false)}
                  className="ink-button bg-white text-[#141414] px-3 py-1 rounded-lg text-xs font-bold"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {(Object.keys(GADGETS) as GadgetId[]).map((id) => {
                const gadget = GADGETS[id];
                const isUnlocked = unlockedGadgets.includes(id);
                const isEquipped = equippedGadget === id;
                const canAfford = totalCoins >= gadget.cost;

                return (
                  <div
                    key={id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border-2 ${
                      isEquipped
                        ? 'bg-[#00e5ff]/15 border-[#141414] shadow-[2px_2px_0_#141414]'
                        : 'bg-[#fafafa] border-[#141414]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-[#141414]">
                          {gadget.name}
                        </span>
                        {isEquipped && (
                          <span className="text-[10px] font-bold bg-[#141414] text-white px-2 py-0.5 rounded">
                            EQUIPPED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#525252] mt-0.5">{gadget.description}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!isUnlocked && !canAfford}
                      onClick={() => handleBuyOrEquipGadget(id)}
                      className={`ink-button shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap ${
                        isEquipped
                          ? 'bg-[#e5e5e5] text-[#141414]'
                          : isUnlocked
                          ? 'bg-[#00e5ff] text-[#141414]'
                          : canAfford
                          ? 'bg-[#00e5ff] text-[#141414]'
                          : 'bg-[#e5e5e5] text-[#8a8a8a] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      {isEquipped
                        ? 'Unequip'
                        : isUnlocked
                        ? 'Equip'
                        : `Unlock (${gadget.cost}c)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
