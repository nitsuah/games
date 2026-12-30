import { useState, useCallback, useRef, useEffect } from 'react';
import { useSound } from '@/utils/audio/useSound';
import { useAudio } from '@/contexts/AudioContext';
import { useSettings } from '@/contexts/SettingsContext';
import styles from './Game.module.css';
import GameCanvas from '@/lib/asteroid/_comp/Game/GameCanvas';
import dynamic from 'next/dynamic';
import { useTouchInput } from './hooks/useTouchInput';
import { useGameAudio } from './hooks/useGameAudio';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useGameEffects } from './hooks/useGameEffects';
import { useWaveCompletion } from './hooks/useWaveCompletion';
import { usePlayerCollision } from './hooks/usePlayerCollision';
import { handleTargetHit as handleTargetHitFn, awardHit } from '@/lib/asteroid/_comp/Game/handleTargetHit';
import { handleMiss as handleMissFn } from '@/lib/asteroid/_comp/Game/handleMiss';
import { restartGame as restartGameFn } from '@/lib/asteroid/_comp/Game/restartGame';
import { handlePlayerHit as handlePlayerHitFn } from '@/lib/asteroid/_comp/Game/handlePlayerHit';
import { handleKeyDown as handleKeyDownFn } from '@/lib/asteroid/_comp/Game/handleKeyDown';
import { loadSavedScores as loadSavedScoresFn } from '@/lib/asteroid/_comp/Game/loadSavedScores';
import { INITIAL_AMMO, INITIAL_HEALTH } from '@/lib/asteroid/_comp/config';
import { endRun } from '@/lib/asteroid/_comp/Game/handleGameOver';
import { generateInitialTargets } from '@/lib/asteroid/_comp/Game/generateTargets';
import { useScreenShake } from '@/lib/shared/ui/useScreenShake';
import { pauseComboTimer, resumeComboTimer } from './comboTimer';
import usePowerUps from '../../../../_components/effects/usePowerUps';

// Dynamically import overlays and UI components on the client to keep server bundles small
const FlashOverlays = dynamic(() => import('@/lib/asteroid/_comp/UI/FlashOverlays'), { ssr: false });
const GameOverOverlay = dynamic(() => import('@/lib/asteroid/_comp/UI/GameOverOverlay'), { ssr: false });
const ScoreDisplay = dynamic(() => import('@/lib/asteroid/_comp/UI/ScoreDisplay'), { ssr: false });
const WeaponDisplay = dynamic(() => import('@/lib/asteroid/_comp/UI/WeaponDisplay'), { ssr: false });
const DynamicCrosshair = dynamic(() => import('@/lib/asteroid/_comp/UI/DynamicCrosshair'), { ssr: false });
const PowerUpIndicator = dynamic(() => import('@/lib/asteroid/_comp/UI/PowerUpIndicator'), { ssr: false });
const HealthBar = dynamic(() => import('@/lib/asteroid/_comp/UI/HealthBar'), { ssr: false });
const FPSCounter = dynamic(() => import('@/lib/asteroid/_comp/UI/FPSCounter'), { ssr: false });
const AmmoIndicator = dynamic(() => import('@/lib/asteroid/_comp/UI/AmmoIndicator'), { ssr: false });
const ComboDisplay = dynamic(() => import('@/lib/asteroid/_comp/UI/ComboDisplay'), { ssr: false });
const WaveIndicator = dynamic(() => import('@/lib/asteroid/_comp/UI/WaveIndicator'), { ssr: false });
const DebugMenu = dynamic(() => import('@/lib/asteroid/_comp/UI/DebugMenu'), { ssr: false });
const WaveTransition = dynamic(() => import('@/lib/asteroid/_comp/UI/WaveTransition'), { ssr: false });
const PauseMenu = dynamic(() => import('@/lib/asteroid/_comp/UI/PauseMenu'), { ssr: false });
const SlowMotionOverlay = dynamic(() => import('@/lib/asteroid/_comp/UI/SlowMotionOverlay'), { ssr: false });
const HealthVignette = dynamic(() => import('@/lib/fps/_comps/HealthVignette'), { ssr: false });
const MuzzleFlashOverlay = dynamic(() => import('@/lib/asteroid/_comp/UI/MuzzleFlashOverlay'), { ssr: false });
const ProximityWarning = dynamic(() => import('@/lib/asteroid/_comp/UI/ProximityWarning'), { ssr: false });
const KillStreakAnnouncement = dynamic(() => import('@/lib/asteroid/_comp/UI/KillStreakAnnouncement'), { ssr: false });
const SettingsMenu = dynamic(() => import('@/lib/asteroid/_comp/UI/SettingsMenu'), { ssr: false });
import { GameControls } from '@/_components/shared/GameControls';

// The page loads this with next/dynamic, which keeps `ref` for itself in the pages
// router, so the touch controls get their handle through `controlsRef`.
const Game = (props) => {
  const { onHit, onMiss } = props;

  // Touch input state - exposed to the page through controlsRef
  const {
    touchMovementKeysRef,
    touchAimInputRef,
    touchShootRef,
    touchReloadRef,
  } = useTouchInput(props.controlsRef);

  const { musicEnabled } = useAudio();
  const { settings } = useSettings();
  const [shakeStyle, triggerShake] = useScreenShake(settings.reduceMotion);

  // Core game state
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboMultiplier, setComboMultiplier] = useState(1);
  const comboTimerRef = useRef(null);
  const comboDeadlineRef = useRef(null);
  const comboRemainingRef = useRef(null);
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  // The pause menu and the settings panel both halt the game.
  const halted = paused || showSettings;
  // Halting holds the active combo window instead of letting it expire while
  // the player is unable to shoot. Resume with the exact remaining duration.
  useEffect(() => {
    if (halted) {
      pauseComboTimer(comboTimerRef, comboDeadlineRef, comboRemainingRef);
      return;
    }
    resumeComboTimer(
      comboTimerRef,
      comboDeadlineRef,
      comboRemainingRef,
      () => {
        setCombo(0);
        setComboMultiplier(1);
      },
    );
  }, [halted]);

  const [highScore, setHighScore] = useState(0);
  const [bestAccuracy, setBestAccuracy] = useState(0);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [health, setHealth] = useState(INITIAL_HEALTH);
  const [trailQuality, setTrailQuality] = useState(() => {
    try {
      if (typeof localStorage !== 'undefined') return localStorage.getItem('trailQuality') || 'high'
    } catch {
      // ignore
    }
    return 'high'
  });

  // Wave system state
  const [currentWave, setCurrentWave] = useState(1);
  const [highestWave, setHighestWave] = useState(1);
  const [showWaveTransition, setShowWaveTransition] = useState(false);

  // Initialize with first wave targets
  const [targets, setTargets] = useState(() => generateInitialTargets(10, 1, settings?.colorblindMode));
  const { playSound, pauseSound, isReady: isAudioReady } = useSound();

  // Weapon state
  const [weapon, setWeapon] = useState('spread');
  const [ammo, setAmmo] = useState({ ...INITIAL_AMMO });
  const [cooldowns, setCooldowns] = useState({
    spread: 0,
    laser: 0,
    explosive: 0,
  });
  const [showLaser, setShowLaser] = useState([]);

  // Replace flashes state with a queue of active flashes
  const [flashQueue, setFlashQueue] = useState([]);

  // Flash helper
  const showFlash = (type, duration = 100) => {
    const id = `${type}-${Date.now()}-${Math.random()}`;
    setFlashQueue((prev) => [...prev, { id, type }]);
    setTimeout(() => {
      setFlashQueue((prev) => prev.filter((f) => f.id !== id));
    }, duration);
  };

  // Score popups state
  const [scorePopups, setScorePopups] = useState([]);

  // Crosshair state
  const [playerVelocity, setPlayerVelocity] = useState(0);
  const [crosshairHitFlash, setCrosshairHitFlash] = useState(false);
  const [showMuzzleFlash, setShowMuzzleFlash] = useState(false);
  const [showKillStreak, setShowKillStreak] = useState(false);

  // Power-up and flash overlay state/logic
  const {
    shieldActive,
    setShieldActive,
    rapidFireActive,
    setRapidFireActive,
    slowMotionActive,
    setSlowMotionActive,
    invincibilityActive,
    setInvincibilityActive,
    speedBoostActive,
    setSpeedBoostActive,
    handlePowerUpCollect,
    clearPowerUpTimers,
  } = usePowerUps(setHealth, setTargets, showFlash, setAmmo, halted);

  // Game audio
  useGameAudio({
    musicEnabled,
    gameOver,
    paused,
    showWaveTransition,
    currentWave,
    settings,
    playSound,
    pauseSound,
    isAudioReady,
  });

  // Keyboard shortcuts
  useKeyboardShortcuts({
    setTrailQuality,
    paused,
    gameOver,
    showSettings,
    setShowSettings,
  });

  // Game effects (combo milestones, kill streaks, muzzle flash, heartbeat)
  useGameEffects({
    combo,
    ammo,
    weapon,
    health,
    gameOver,
    setShowKillStreak,
    setShowMuzzleFlash,
  });

  // Wave completion
  useWaveCompletion({
    gameOver,
    paused: halted,
    showWaveTransition,
    targets,
    currentWave,
    highestWave,
    setHighestWave,
    setCurrentWave,
    setShowWaveTransition,
    setTargets,
    settings,
  });

  // Player collision
  usePlayerCollision({
    gameOver,
    health,
    shieldActive,
    invincibilityActive,
    setHealth,
    setGameOver,
    pauseSound,
    playSound,
    showFlash,
    setShieldActive,
  });

  // Load saved scores
  useEffect(() => {
    loadSavedScoresFn({ setHighScore, setBestAccuracy });
  }, [setHighScore, setBestAccuracy]);

  // Apply volume settings from SettingsContext
  useEffect(() => {
    // Apply music volume to DynamicMusicSystem
    import('@/utils/audio/DynamicMusicSystem').then((module) => {
      const musicSystem = module.getDynamicMusicSystem();
      const musicVolume = settings.masterVolume * settings.musicVolume;
      musicSystem.setVolume(musicVolume);
    });

    // Apply SFX volume to SoundManager
    import('@/utils/audio/SoundManager').then((module) => {
      const soundManager = module.default;
      const sfxVolume = settings.masterVolume * settings.sfxVolume;
      soundManager.setSfxVolume(sfxVolume);
    });
  }, [settings.masterVolume, settings.musicVolume, settings.sfxVolume]);

  // Apply high contrast mode
  useEffect(() => {
    import('@/utils/highContrastMode').then((module) => {
      module.applyHighContrastMode(settings.highContrast);
    });
  }, [settings.highContrast]);

  // Weapon switch, ammo, & reload handler
  useEffect(() => {
    const handleKeyDown = (e) => handleKeyDownFn(e, setWeapon, setAmmo, setPaused, halted);
    // The on-screen RELOAD button does what the R key does.
    const handleTouchReload = () => handleKeyDown({ code: 'KeyR' });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchReload', handleTouchReload);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchReload', handleTouchReload);
    };
  }, [setWeapon, setAmmo, halted]);

  // Mouse wheel weapon cycling
  useEffect(() => {
    const weaponOrder = ['spread', 'laser', 'explosive', 'aa', 'plasma'];

    const handleWheel = (e) => {
      // Only cycle weapons when pointer is locked (in game)
      if (!document.pointerLockElement || gameOver || paused) return;

      e.preventDefault();

      setWeapon((currentWeapon) => {
        const currentIndex = weaponOrder.indexOf(currentWeapon);
        if (currentIndex === -1) return currentWeapon;

        // Scroll up = previous weapon, scroll down = next weapon
        const direction = e.deltaY < 0 ? -1 : 1;
        const newIndex = (currentIndex + direction + weaponOrder.length) % weaponOrder.length;

        return weaponOrder[newIndex];
      });
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [setWeapon, gameOver, paused]);

  // Load highest wave from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('highestWave');
    if (saved) {
      setHighestWave(parseInt(saved, 10));
    }
  }, [setHighestWave]);

  // HANDLE HIT
  const handleTargetHit = useCallback(
    (targetId) => {
      handleTargetHitFn({
        targetId,
        cooldowns,
        weapon,
        ammo,
        setTargets,
        setHits,
        setScore,
        onHit,
        targetRefs,
        setCombo,
        setComboMultiplier,
        comboTimerRef,
        comboDeadlineRef,
        comboRemainingRef,
        setScorePopups, // Add score popup creation
      });

      // Trigger crosshair hit flash
      setCrosshairHitFlash(true);
      setTimeout(() => setCrosshairHitFlash(false), 200);
    },
    [cooldowns, weapon, ammo, setTargets, setHits, setScore, onHit, setScorePopups, setCrosshairHitFlash]
  );
  // A weapon destroyed a target (the weapon has already marked it hit).
  const handleShotHit = useCallback(() => {
    awardHit({
      setHits,
      setScore,
      onHit,
      setCombo,
      setComboMultiplier,
      comboTimerRef,
      comboDeadlineRef,
      comboRemainingRef,
    });
    setCrosshairHitFlash(true);
    setTimeout(() => setCrosshairHitFlash(false), 200);
  }, [onHit, setScore]);

  // The run ends when health runs out.
  useEffect(() => {
    if (health > 0 || gameOver) return;
    endRun({
      setGameOver,
      pauseSound,
      playSound,
      hits,
      misses,
      score,
      highScore,
      setHighScore,
      setIsNewHighScore,
      bestAccuracy,
      setBestAccuracy,
    });
    // Only health and gameOver end a run; the rest is read at that moment.
  }, [health, gameOver]);

  // Add logging to confirm splitting logic
  useEffect(() => {
    // console.debug('Targets updated:', targets);
  }, [targets]);

  // HANDLE MISS
  const handleMissCallback = useCallback(
    () =>
      handleMissFn({
        setMisses,
        onMiss,
        setCombo,
        setComboMultiplier,
        comboTimerRef,
        comboDeadlineRef,
        comboRemainingRef,
      }),
    [setMisses, onMiss, setCombo, setComboMultiplier, comboTimerRef]
  );

  // HANDLE RESTART
  const restartGame = () =>
    restartGameFn({
      setScore,
      setHits,
      setMisses,
      setGameOver,
      setHealth,
      setWeapon,
      setAmmo,
      setCooldowns,
      setTargets,
      setShieldActive,
      setRapidFireActive,
      setSlowMotionActive,
      setInvincibilityActive,
      setSpeedBoostActive,
      setCombo,
      setComboMultiplier,
      comboTimerRef,
      comboDeadlineRef,
      comboRemainingRef,
      setCurrentWave,
      setShowWaveTransition,
      clearPowerUpTimers,
      colorblindMode: settings.colorblindMode,
    });

  // HANDLE REFS
  const targetRefs = useRef({});

  // Red flash effect when player is hit
  const handlePlayerHit = useCallback(
    (targetSize) =>
      handlePlayerHitFn({
        targetSize,
        setHealth,
        showFlash,
        playSound,
        triggerShake,
        defense: {
          shieldActive,
          setShieldActive,
          invincibilityActive,
        },
      }),
    [setHealth, showFlash, playSound, triggerShake, shieldActive, setShieldActive, invincibilityActive]
  );

  // Game effects hook already handles combo milestones, kill streaks, muzzle flash, heartbeat

  return (
    <div className={styles.gameContainer} style={shakeStyle}>
      {!paused && (
        <GameControls
          onPause={() => setPaused(true)}
          onRestart={restartGame}
          paused={false}
          keyboardShortcut={false}
        />
      )}
      <HealthVignette health={health} />
      <FlashOverlays flashQueue={flashQueue} />
      <GameCanvas
        gameOver={gameOver}
        // Settings halt the simulation too, so nothing can hit the player behind the menu.
        paused={halted}
        showWaveTransition={showWaveTransition}
        health={health}
        targets={targets}
        setTargets={setTargets}
        setHealth={setHealth}
        setGameOver={setGameOver}
        playSound={playSound}
        pauseSound={pauseSound}
        onHit={onHit}
        onShotHit={handleShotHit}
        onMiss={handleMissCallback}
        weapon={weapon}
        ammo={ammo}
        setAmmo={setAmmo}
        cooldowns={cooldowns}
        setCooldowns={setCooldowns}
        showLaser={showLaser}
        setShowLaser={setShowLaser}
        handlePowerUpCollect={handlePowerUpCollect}
        handleTargetHit={handleTargetHit}
        handlePlayerHit={handlePlayerHit}
        shieldActive={shieldActive}
        setShieldActive={setShieldActive}
        rapidFireActive={rapidFireActive}
        invincibilityActive={invincibilityActive}
        speedBoostActive={speedBoostActive}
        trailQuality={trailQuality}
        scorePopups={scorePopups}
        setPlayerVelocity={setPlayerVelocity}
        // Pass touch refs directly so they stay reactive
        touchMovementKeysRef={touchMovementKeysRef}
        touchAimInputRef={touchAimInputRef}
        touchShootInputRef={touchShootRef}
        touchReloadInputRef={touchReloadRef}
      />
      {/* HUD Layout - Organized in 4 corners */}

      {/* TOP LEFT - FPS */}
      {process.env.NODE_ENV === 'development' && (
        <div style={{ position: 'fixed', top: 16, left: 16, zIndex: 500 }}>
          <FPSCounter />
        </div>
      )}

      {/* TOP RIGHT - Wave, Score & Combo */}
      <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 500, display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'flex-end' }}>
        <WaveIndicator wave={currentWave} showTransition={showWaveTransition} highestWave={highestWave} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
          <ScoreDisplay score={score} />
          <ComboDisplay combo={combo} multiplier={comboMultiplier} />
        </div>
      </div>

      {/* RIGHT SIDE - Power-ups */}
      <div style={{ position: 'fixed', top: '200px', right: 16, zIndex: 500 }}>
        <PowerUpIndicator
          shieldActive={shieldActive}
          rapidFireActive={rapidFireActive}
          slowMotionActive={slowMotionActive}
          invincibilityActive={invincibilityActive}
          speedBoostActive={speedBoostActive}
        />
      </div>

      {/* BOTTOM RIGHT - Health, Weapon & Ammo */}
      <div className={styles.vitals}>
        <HealthBar health={health} maxHealth={INITIAL_HEALTH} />
        <AmmoIndicator weapon={weapon} ammo={ammo} />
        <WeaponDisplay weapon={weapon} ammo={ammo} cooldowns={cooldowns} />
      </div>

      {/* BOTTOM LEFT - Debug menu */}
      {process.env.NODE_ENV === 'development' && (
        <DebugMenu trailQuality={trailQuality} setTrailQuality={setTrailQuality} />
      )}
      {!paused && !gameOver && !showSettings && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); document.exitPointerLock?.(); setShowSettings(true); }}
          onMouseDown={(e) => e.stopPropagation()}
          aria-label="Open settings"
          title="Settings (O)"
          className={styles.settingsButton}
          style={{
            position: 'fixed', bottom: 16, left: 16, zIndex: 600, width: 44, height: 44, fontSize: 22,
            borderRadius: '50%', border: '2px solid #00ffff', background: 'rgba(0,0,0,0.8)', cursor: 'pointer',
          }}
        >
          ⚙️
        </button>
      )}

      {/* Dynamic Crosshair - replaces ShotReticle */}
      {!gameOver && !paused && (
        <DynamicCrosshair
          weapon={weapon}
          velocity={playerVelocity}
          onHit={crosshairHitFlash}
        />
      )}

      {gameOver && (
        <GameOverOverlay
          score={score}
          isNewHighScore={isNewHighScore}
          hits={hits}
          misses={misses}
          bestAccuracy={bestAccuracy}
          highScore={highScore}
          restartGame={restartGame}
          wave={currentWave}
        />
      )}
      {showWaveTransition && !gameOver && (
        <WaveTransition
          wave={currentWave}
          score={score}
          highScore={highScore}
          isNewHighScore={score > highScore}
          accuracy={hits + misses > 0 ? (hits / (hits + misses)) * 100 : 0}
        />
      )}
      {paused && !gameOver && (
        <PauseMenu
          onResume={() => setPaused(false)}
          onRestart={() => {
            // Reset all game state using shared restart logic
            restartGameFn({
              setScore,
              setHits,
              setMisses,
              setGameOver,
              setHealth,
              setWeapon,
              setAmmo,
              setCooldowns,
              setTargets,
              setShieldActive,
              setRapidFireActive,
              setSlowMotionActive,
              setInvincibilityActive,
              setSpeedBoostActive,
              setCombo,
              setComboMultiplier,
              comboTimerRef,
              comboDeadlineRef,
              comboRemainingRef,
              setCurrentWave,
              setShowWaveTransition,
              clearPowerUpTimers,
              colorblindMode: settings.colorblindMode,
            });
            setShowLaser([]);
            setFlashQueue([]);
            setPaused(false);
            setIsNewHighScore(false);
            // Restart background music
            pauseSound('bgm');
            playSound('bgm');
          }}
          onQuit={() => {
            // Quit to main menu
            pauseSound('bgm');
            document.exitPointerLock();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('asteroid:quit'));
              window.location.href = '/';
            }
          }}
          score={score}
        />
      )}
      <SlowMotionOverlay active={slowMotionActive} />
      <MuzzleFlashOverlay active={showMuzzleFlash} weapon={weapon} />
      <ProximityWarning targets={targets} playerPosition={[0, 0, 0]} />
      {showKillStreak && <KillStreakAnnouncement combo={combo} onComplete={() => setShowKillStreak(false)} />}
      {showSettings && (
        <SettingsMenu
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
};

export default Game;
