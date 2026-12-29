import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { PlayerShip } from './components/PlayerShip';
import { EnemyFormation } from './components/EnemyFormation';
import { UFO } from './components/UFO';
import { EnemyShootingSystem } from '@/lib/shared/combat/EnemyShootingSystem';
import { ShieldSystem } from '@/lib/shared/physics/ShieldSystem';
import { WaveManager } from '@/lib/shared/progression/WaveManager';
import { LivesManager } from '@/lib/shared/progression/LivesManager';
import HighScoreManager from '@/lib/shared/scoring/HighScoreManager';
import { SimpleSoundSystem } from '@/lib/shared/audio/SimpleSoundSystem';
import { GameControls } from '@/_components/shared/GameControls';
import { VirtualJoystick } from '@/_components/shared/gamepad/VirtualJoystick';
import { ShootButton } from '@/_components/shared/gamepad/ShootButton';

const GameContainer = styled.div`
  position: relative;
  width: 100%;
  max-width: 700px;
  aspect-ratio: 4/3;
  background: #000;
  border: 4px solid #333;
  margin: 0 auto;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;

  @media (max-width: 600px) {
    border-width: 2px;
  }

  /* Portrait mobile: controls overlay on bottom of game area */
  @media (max-width: 600px) and (orientation: portrait) {
    padding-bottom: 80px; /* space for overlaid controls */
  }
`;

/* On-screen controls - responsive layout for mobile */
const TouchControls = styled.div`
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  padding: 0 16px 12px;
  pointer-events: none;
  box-sizing: border-box;
  z-index: 10;

  @media (hover: hover) and (pointer: fine) {
    display: none;
  }

  /* Portrait: controls overlaid at bottom of game area */
  @media (max-width: 600px) and (orientation: portrait) {
    position: absolute;
    bottom: 0;
    padding-bottom: max(12px, env(safe-area-inset-bottom));
  }

  /* Landscape mobile: controls beside canvas */
  @media (max-width: 900px) and (orientation: landscape) {
    position: relative;
    width: auto;
    max-width: none;
    height: 100%;
    padding: 0 8px;
    align-items: center;
    flex-direction: row;
    justify-content: space-between;
  }

  > div { pointer-events: auto; }
  > button { pointer-events: auto; }

  /* Landscape: joystick on left, shoot on right */
  @media (max-width: 900px) and (orientation: landscape) {
    > div:first-child { order: -1; margin-right: auto; }
    > button:last-child { order: 1; margin-left: auto; }
  }
`;

const Canvas = styled.canvas`
  display: block;
  width: 100%;
  height: auto;
  max-width: 600px;
  aspect-ratio: 4/3;
  background: #000;
  box-shadow: 0 0 24px #000a;
  border-radius: 12px;
`;

const UIOverlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  padding: 20px;
  display: flex;
  justify-content: space-between;
  color: #fff;
  font-family: 'Courier New', monospace;
  font-size: 20px;
  pointer-events: none;
  box-sizing: border-box;
  @media (max-width: 600px) {
    font-size: 14px;
    padding: 10px;
  }
`;

const GameOverScreen = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.9);
  padding: 40px;
  border: 2px solid #fff;
  text-align: center;
  color: #fff;
  font-family: 'Courier New', monospace;
`;

const Button = styled.button`
  background: #fff;
  color: #000;
  border: none;
  padding: 10px 20px;
  font-size: 18px;
  cursor: pointer;
  margin-top: 20px;
  font-family: 'Courier New', monospace;
  
  &:hover {
    background: #ccc;
  }
`;

const SpaceInvadersRun = ({ onRestart }: { onRestart: () => void }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [highScore, setHighScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  useEffect(() => {
    pausedRef.current = paused;
    // Keys or buttons held into the pause menu must not carry back into the run.
    if (paused) Object.assign(gameState.current.input, { left: false, right: false, fire: false });
  }, [paused]);

  const gameState = useRef({
    player: null as PlayerShip | null,
    formation: null as EnemyFormation | null,
    ufo: null as UFO | null,
    shootingSystem: null as EnemyShootingSystem | null,
    shieldSystem: null as ShieldSystem | null,
    waveManager: new WaveManager({ initialWave: 1 }),
    livesManager: new LivesManager({ initialLives: 3 }),
    highScoreManager: new HighScoreManager('space-invaders'),
    soundSystem: new SimpleSoundSystem(),
    input: { left: false, right: false, fire: false },
    isRunning: false,
    lastTime: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const state = gameState.current;

    // Initialize game objects
    state.player = new PlayerShip(canvas.width);
    state.formation = new EnemyFormation(canvas.width);
    state.formation.init(1);
    state.ufo = new UFO(canvas.width);
    state.shootingSystem = new EnemyShootingSystem();
    state.shieldSystem = new ShieldSystem();
    state.shieldSystem.init(4, canvas.width);

    setHighScore(state.highScoreManager.getHighScore());

    // Input handling
    const handleKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.key === 'ArrowLeft') state.input.left = true;
      if (e.key === 'ArrowRight') state.input.right = true;
      if (e.key === ' ') state.input.fire = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') state.input.left = false;
      if (e.key === 'ArrowRight') state.input.right = false;
      if (e.key === ' ') state.input.fire = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Game Loop
    const loop = (timestamp: number) => {
      if (!state.isRunning) return;
      // Keep the loop alive while paused so Resume continues the same game.
      if (pausedRef.current) { state.lastTime = timestamp; requestAnimationFrame(loop); return; }

      const dt = (timestamp - state.lastTime) / 1000;
      state.lastTime = timestamp;

      // Clear canvas
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Update & Draw Player
      if (state.player && state.shootingSystem) {
        state.player.update(dt, state.input, state.shootingSystem);
        state.player.draw(ctx);
      }

      // Update & Draw Enemy Formation
      if (state.formation && state.shootingSystem) {
        state.formation.update(dt);
        state.formation.draw(ctx);

        // Check if formation reached player
        if (state.formation.getLowestEnemyY() > canvas.height - 100) {
          state.soundSystem.gameOver();
          setGameOver(true);
          state.isRunning = false;
        }
      }

      // Update & Draw UFO
      if (state.ufo) {
        state.ufo.update(dt);
        state.ufo.draw(ctx);
      }

      // Update & Draw Shooting System
      if (state.shootingSystem && state.formation) {
        const shouldFire = state.shootingSystem.update(dt, state.formation.getActiveCount(), level);

        // Enemy shooting
        if (shouldFire && state.formation.getActiveCount() > 0) {
          const activeEnemies = state.formation.enemies.filter(e => e.active);
          const randomEnemy = activeEnemies[Math.floor(Math.random() * activeEnemies.length)];
          if (randomEnemy) {
            state.shootingSystem.spawnBullet(randomEnemy.x + randomEnemy.width / 2, randomEnemy.y + randomEnemy.height, false);
          }
        }

        // Check bullet collisions with enemies
        const playerBullets = state.shootingSystem.bullets.filter(b => b.isPlayer && b.active);
        for (const bullet of playerBullets) {
          const hitEnemy = state.formation.checkCollision(bullet);
          if (hitEnemy) {
            bullet.active = false;
            state.soundSystem.destroy();
            const points = hitEnemy.type === 0 ? 10 : hitEnemy.type === 1 ? 20 : 30;
            setScore(prev => {
              const newScore = prev + points;
              if (newScore > state.highScoreManager.getHighScore()) {
                state.highScoreManager.saveHighScore(newScore);
                setHighScore(newScore);
              }
              return newScore;
            });
          }
        }

        // Check bullet collisions with UFO
        if (state.ufo && state.ufo.active) {
          for (const bullet of playerBullets) {
            if (bullet.x > state.ufo.x && bullet.x < state.ufo.x + state.ufo.width &&
              bullet.y > state.ufo.y && bullet.y < state.ufo.y + state.ufo.height) {
              bullet.active = false;
              state.ufo.active = false;
              state.soundSystem.powerUp();
              setScore(prev => {
                const newScore = prev + 100;
                if (newScore > state.highScoreManager.getHighScore()) {
                  state.highScoreManager.saveHighScore(newScore);
                  setHighScore(newScore);
                }
                return newScore;
              });
            }
          }
        }

        // Check bullet collisions with player
        if (state.player) {
          const enemyBullets = state.shootingSystem.bullets.filter(b => !b.isPlayer && b.active);
          for (const bullet of enemyBullets) {
            if (bullet.x > state.player.x && bullet.x < state.player.x + state.player.width &&
              bullet.y > state.player.y && bullet.y < state.player.y + state.player.height) {
              bullet.active = false;
              if (state.livesManager.loseLife()) {
                setLives(state.livesManager.lives);
                state.player.reset();
                state.soundSystem.hit();
              } else {
                state.soundSystem.gameOver();
                setGameOver(true);
                state.isRunning = false;
              }
            }
          }
        }

        // Check bullet collisions with shields
        if (state.shieldSystem) {
          for (const bullet of state.shootingSystem.bullets) {
            if (bullet.active && state.shieldSystem.checkCollision(bullet)) {
              bullet.active = false;
            }
          }
        }

        state.shootingSystem.draw(ctx);
      }

      // Draw Shields
      if (state.shieldSystem) {
        state.shieldSystem.draw(ctx);
      }

      // Check for level clear
      if (state.formation && state.formation.getActiveCount() === 0) {
        const nextLevel = state.waveManager.nextWave();
        setLevel(nextLevel);
        state.formation.init(nextLevel);
        state.shootingSystem?.reset();
        state.shieldSystem?.init(4, canvas.width);
      }

      requestAnimationFrame(loop);
    };

    state.isRunning = true;
    state.lastTime = performance.now();
    requestAnimationFrame(loop);

    return () => {
      state.isRunning = false;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
    // Empty dependency array is intentional: this effect initializes the entire game
    // and all state functions (setScore, setLives, etc.) are stable from React
  }, []);

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    <GameContainer>
      <GameControls
        onPause={() => setPaused(p => !p)}
        onRestart={onRestart}
        paused={paused}
      />
      <Canvas ref={canvasRef} width={800} height={600} />
      <UIOverlay>
        <div>SCORE: {score}</div>
        <div>LEVEL: {level}</div>
        <div>LIVES: {lives}</div>
        <div>HI: {highScore}</div>
      </UIOverlay>

      {gameOver && (
        <GameOverScreen>
          <h2>GAME OVER</h2>
          <p>Final Score: {score}</p>
          <Button onClick={onRestart}>TRY AGAIN</Button>
        </GameOverScreen>
      )}

      {/* Touch controls - responsive for portrait/landscape mobile */}
      <TouchControls>
        <VirtualJoystick onMove={(x, y) => {
          gameState.current.input.left = x < -0.5;
          gameState.current.input.right = x > 0.5;
        }} />
        <ShootButton onShoot={() => { gameState.current.input.fire = true; setTimeout(() => gameState.current.input.fire = false, 100); }} />
      </TouchControls>
    </GameContainer>
    </div>
  );
};

export const SpaceInvadersGame = () => {
  // A new key mounts a fresh run: clean state without reloading the page.
  const [run, setRun] = useState(0);
  return <SpaceInvadersRun key={run} onRestart={() => setRun((n) => n + 1)} />;
};
