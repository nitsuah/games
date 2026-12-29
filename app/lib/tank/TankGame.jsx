import { useRef, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import { createCanvasTouchTracker } from './touchAim';

import {
  WORLD_W,
  WORLD_H,
  TURRET_LEN,
  BULLET_R,
  CONFIGS,
  POWERUP_COLORS,
  buildWalls,
  circleRectOverlap,
  findSpawn,
  makeTank,
  makeBullet,
  makePowerUp,
  scatterPowerUps,
  pushOutOfWalls,
  spawnExplosion,
} from './tankLogic';
import { drawFrame } from './tankRenderer';
import { VirtualJoystick } from '@/_components/shared/gamepad/VirtualJoystick';
import { ShootButton } from '@/_components/shared/gamepad/ShootButton';

// ─── Main component ────────────────────────────────────────────────────────────
function TouchControls({ keysRef }) {
  const drive = (x, y) => {
    const keys = keysRef.current;
    keys.KeyA = x < -0.35;
    keys.KeyD = x > 0.35;
    keys.KeyW = y < -0.35;
    keys.KeyS = y > 0.35;
  };
  return (
    <div className="tank-touch">
      <style>{`
        .tank-touch > div { position: fixed; left: 16px; bottom: 72px; }
        .tank-touch > button { position: fixed; right: 24px; bottom: 150px; }
      `}</style>
      <VirtualJoystick onMove={drive} />
      <ShootButton onHold={(held) => { keysRef.current.Space = held; }} />
    </div>
  );
}

export default function TankGame({ onGameOver, paused: externalPaused = false, onPauseToggle }) {
  const router    = useRouter();
  const canvasRef = useRef(null);
  const stateRef  = useRef(null);   // mutable game state
  const rafRef    = useRef(null);
  const keysRef   = useRef({});
  const mouseRef  = useRef({ x: 0, y: 0, down: false });
  const pausedRef = useRef(false);
  const onGameOverRef      = useRef(onGameOver);
  const onPauseToggleRef   = useRef(onPauseToggle);
  const gameOverTimeoutRef = useRef(null);
  useEffect(() => { onGameOverRef.current    = onGameOver;    }, [onGameOver]);
  useEffect(() => { onPauseToggleRef.current = onPauseToggle; }, [onPauseToggle]);

  // HUD values that trigger re-renders
  const [hud, setHud] = useState({ hp: 100, maxHp: 100, ammo: CONFIGS.player.ammo, maxAmmo: CONFIGS.player.ammo, score: 0, elapsed: 0, shield: false, speed: false, gameOver: false });

  useEffect(() => {
    pausedRef.current = externalPaused;
  }, [externalPaused]);

  // ── Init ───────────────────────────────────────────────────────────────────
  const initGame = useCallback(() => {
    if (gameOverTimeoutRef.current) {
      clearTimeout(gameOverTimeoutRef.current);
      gameOverTimeoutRef.current = null;
    }
    const walls = buildWalls();
    const startX = WORLD_W / 2;
    const startY = WORLD_H / 2;
    const player = makeTank('player', startX, startY, 0);

    stateRef.current = {
      player,
      enemies: [
        makeTank('basic', ...Object.values(findSpawn(walls, startX, startY))),
        makeTank('basic', ...Object.values(findSpawn(walls, startX, startY))),
        makeTank('fast',  ...Object.values(findSpawn(walls, startX, startY))),
      ],
      bullets: [],
      powerUps: scatterPowerUps(walls),
      walls,
      particles: [],
      score: 0,
      elapsed: 0, // seconds
      spawnTimer: 0,
      spawnInterval: 12, // seconds between enemy waves
      camera: { x: startX, y: startY }, // camera tracks world position (center)
      gameOver: false,
    };
    setHud({ hp: 100, maxHp: 100, ammo: CONFIGS.player.ammo, maxAmmo: CONFIGS.player.ammo, score: 0, elapsed: 0, shield: false, speed: false, gameOver: false });
  }, []);

  // ── Game loop ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    initGame();

    const resize = () => {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const onKey = (e) => {
      keysRef.current[e.code] = e.type === 'keydown';
      if ((e.code === 'Escape' || e.code === 'KeyP') && e.type === 'keydown' && !e.repeat) {
        onPauseToggleRef.current?.();
      }
      if (e.code === 'Space') e.preventDefault();
    };
    const onMouse = (e) => {
      // A release anywhere stops firing, even over the touch controls.
      if (e.type === 'mouseup') mouseRef.current.down = false;
      // A press on the joystick or FIRE must not swing the turret there.
      if (e.target?.closest?.('[data-touch-control]')) return;
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      if (e.type === 'mousedown') mouseRef.current.down = true;
      if (e.type === 'mouseup')   mouseRef.current.down = false;
    };
    const touchAim = createCanvasTouchTracker();
    const updateTouchAim = (touch) => {
      if (!touch) return;
      mouseRef.current.x = touch.clientX;
      mouseRef.current.y = touch.clientY;
    };
    const onTouchStart = (e) => updateTouchAim(touchAim.start(e));
    const onTouchMove = (e) => updateTouchAim(touchAim.move(e));
    const onTouchEnd = (e) => updateTouchAim(touchAim.end(e));

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup',   onKey);
    window.addEventListener('mousemove', onMouse);
    window.addEventListener('mousedown', onMouse);
    window.addEventListener('mouseup',   onMouse);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: true });

    let lastTime = performance.now();
    let hudTimer = 0;

    const loop = (now) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = Math.min((now - lastTime) / 16.67, 3); // ~1 at 60fps, clamp
      lastTime = now;

      const s = stateRef.current;
      if (!s || pausedRef.current || s.gameOver) {
        drawFrame(canvas, s, pausedRef.current);
        return;
      }

      // ── Elapsed time ──
      s.elapsed += dt / 60;

      // ── Player input ──
      const p = s.player;
      const keys = keysRef.current;

      // Body rotation
      const rotSpeed = 0.045 * dt;
      if (keys['KeyA'] || keys['ArrowLeft'])  p.angle -= rotSpeed;
      if (keys['KeyD'] || keys['ArrowRight']) p.angle += rotSpeed;

      // Forward / back
      const curSpeed = p.speed * (p.speedTimer > 0 ? 1.8 : 1) * dt;
      if (keys['KeyW'] || keys['ArrowUp']) {
        const nx = p.x + Math.cos(p.angle) * curSpeed;
        const ny = p.y + Math.sin(p.angle) * curSpeed;
        p.x = nx; p.y = ny;
      }
      if (keys['KeyS'] || keys['ArrowDown']) {
        const nx = p.x - Math.cos(p.angle) * curSpeed * 0.6;
        const ny = p.y - Math.sin(p.angle) * curSpeed * 0.6;
        p.x = nx; p.y = ny;
      }
      pushOutOfWalls(p, s.walls);

      // Turret aims at mouse (screen → world)
      const cam = s.camera;
      const worldMouseX = mouseRef.current.x + cam.x - canvas.width  / 2;
      const worldMouseY = mouseRef.current.y + cam.y - canvas.height / 2;
      p.turretAngle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);

      // Shoot
      if (p.fireCooldown > 0) p.fireCooldown -= dt;
      const wantShoot = mouseRef.current.down || keys['Space'];
      if (wantShoot && p.fireCooldown <= 0 && p.ammo > 0) {
        const bx = p.x + Math.cos(p.turretAngle) * (TURRET_LEN + 6);
        const by = p.y + Math.sin(p.turretAngle) * (TURRET_LEN + 6);
        s.bullets.push(makeBullet(bx, by, p.turretAngle, 'player', p.damage));
        p.fireCooldown = p.fireRate;
        p.ammo = Math.max(0, p.ammo - 1);
      }

      // Ammo regen
      p.ammoTimer -= dt;
      if (p.ammoTimer <= 0 && p.ammo < p.maxAmmo) {
        p.ammo = Math.min(p.maxAmmo, p.ammo + 1);
        p.ammoTimer = 60;
      }

      // Power-up timers
      if (p.shieldTimer  > 0) p.shieldTimer  -= dt;
      if (p.speedTimer   > 0) p.speedTimer   -= dt;
      if (p.invulnTimer  > 0) p.invulnTimer  -= dt;

      // ── Enemy AI ──
      for (const e of s.enemies) {
        if (e.hp <= 0) continue;
        const dx = p.x - e.x, dy = p.y - e.y;
        const dist = Math.hypot(dx, dy);
        const detectR = e.type === 'fast' ? 500 : e.type === 'heavy' ? 300 : 420;

        // State transitions
        if (e.hp / e.maxHp < 0.25 && e.type !== 'heavy') {
          e.state = 'flee';
        } else if (dist < detectR) {
          e.state = 'chase';
        } else if (e.state !== 'flee') {
          e.state = 'patrol';
        }

        // Movement
        let targetX = e.waypointX, targetY = e.waypointY;
        if (e.state === 'chase' || e.state === 'attack') {
          targetX = p.x; targetY = p.y;
        } else if (e.state === 'flee') {
          targetX = p.x - dx * 2; targetY = p.y - dy * 2;
        }

        // Patrol: refresh waypoint
        e.waypointTimer -= dt;
        if (e.state === 'patrol' && (e.waypointTimer <= 0 || Math.hypot(e.x - e.waypointX, e.y - e.waypointY) < 20)) {
          e.waypointX = 60 + Math.random() * (WORLD_W - 120);
          e.waypointY = 60 + Math.random() * (WORLD_H - 120);
          e.waypointTimer = 120;
        }

        const toTargetAngle = Math.atan2(targetY - e.y, targetX - e.x);
        // Smoothly rotate body toward target
        let da = toTargetAngle - e.angle;
        while (da >  Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        e.angle += Math.sign(da) * Math.min(Math.abs(da), 0.04 * dt);
        e.turretAngle = Math.atan2(p.y - e.y, p.x - e.x);

        const eSpeed = e.speed * dt;
        e.x += Math.cos(e.angle) * eSpeed;
        e.y += Math.sin(e.angle) * eSpeed;
        pushOutOfWalls(e, s.walls);

        // Enemy shoot
        if (e.fireCooldown > 0) e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && dist < detectR + 100) {
          const bx = e.x + Math.cos(e.turretAngle) * (TURRET_LEN + 6);
          const by = e.y + Math.sin(e.turretAngle) * (TURRET_LEN + 6);
          s.bullets.push(makeBullet(bx, by, e.turretAngle, 'enemy', e.damage));
          e.fireCooldown = e.fireRate;
        }
      }

      // ── Bullets ──
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;

        // Wall collision
        let hitWall = false;
        for (const w of s.walls) {
          if (circleRectOverlap(b.x, b.y, BULLET_R, w.x, w.y, w.w, w.h)) {
            hitWall = true;
            spawnExplosion(s, b.x, b.y, '#888', 4);
            break;
          }
        }
        if (hitWall || b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H) {
          s.bullets.splice(i, 1);
          continue;
        }

        // Hit player
        if (b.owner === 'enemy' && p.invulnTimer <= 0) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < 22) {
            if (p.shieldTimer <= 0) {
              p.hp -= b.damage;
              spawnExplosion(s, b.x, b.y, '#ff4444', 8);
            } else {
              spawnExplosion(s, b.x, b.y, '#aa44ff', 6);
            }
            p.invulnTimer = 15; // brief invuln after hit
            s.bullets.splice(i, 1);
            if (p.hp <= 0) {
              s.gameOver = true;
              spawnExplosion(s, p.x, p.y, '#ff8800', 30);
            }
            continue;
          }
        }

        // Hit enemies
        if (b.owner === 'player') {
          for (let j = s.enemies.length - 1; j >= 0; j--) {
            const e = s.enemies[j];
            if (e.hp <= 0) continue;
            if (Math.hypot(b.x - e.x, b.y - e.y) < 22) {
              e.hp -= b.damage;
              spawnExplosion(s, b.x, b.y, e.color, 8);
              s.bullets.splice(i, 1);
              if (e.hp <= 0) {
                spawnExplosion(s, e.x, e.y, e.color, 24);
                s.score += CONFIGS[e.type].score;
                s.enemies.splice(j, 1);
              }
              break;
            }
          }
        }
      }

      // ── Power-ups ──
      for (let i = s.powerUps.length - 1; i >= 0; i--) {
        const pu = s.powerUps[i];
        pu.pulse = (pu.pulse + 0.05 * dt) % (Math.PI * 2);
        if (Math.hypot(p.x - pu.x, p.y - pu.y) < 26) {
          switch (pu.type) {
            case 'health': p.hp = Math.min(p.maxHp, p.hp + 30); break;
            case 'ammo':   p.ammo = Math.min(p.maxAmmo, p.ammo + 15); break;
            case 'speed':  p.speedTimer = 300; break;
            case 'shield': p.shieldTimer = 240; break;
          }
          spawnExplosion(s, pu.x, pu.y, POWERUP_COLORS[pu.type], 10);
          s.powerUps.splice(i, 1);
          // Respawn another power-up elsewhere
          const pos = findSpawn(s.walls, p.x, p.y, 200);
          const types = ['health', 'ammo', 'speed', 'shield'];
          s.powerUps.push(makePowerUp(pos.x, pos.y, types[Math.floor(Math.random() * types.length)]));
        }
      }

      // ── Particles ──
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      // ── Spawn more enemies ──
      s.spawnTimer += dt / 60;
      if (s.spawnTimer >= s.spawnInterval) {
        s.spawnTimer = 0;
        s.spawnInterval = Math.max(6, s.spawnInterval - 0.5);
        const difficulty = Math.floor(s.elapsed / 30);
        const typeRoll = Math.random();
        const type = typeRoll < 0.4 + difficulty * 0.05 ? 'fast' :
                     typeRoll < 0.7 + difficulty * 0.03 ? 'basic' : 'heavy';
        const pos = findSpawn(s.walls, p.x, p.y);
        s.enemies.push(makeTank(type, pos.x, pos.y));
      }

      // ── Camera smooth follow ──
      cam.x += (p.x - cam.x) * 0.1 * dt;
      cam.y += (p.y - cam.y) * 0.1 * dt;
      cam.x = Math.max(canvas.width / 2, Math.min(WORLD_W - canvas.width / 2, cam.x));
      cam.y = Math.max(canvas.height / 2, Math.min(WORLD_H - canvas.height / 2, cam.y));

      // ── HUD update (every 6 frames) ──
      hudTimer += dt;
      if (hudTimer >= 6) {
        hudTimer = 0;
        setHud({
          hp: Math.max(0, p.hp),
          maxHp: p.maxHp,
          ammo: p.ammo,
          maxAmmo: CONFIGS.player.ammo,
          score: s.score,
          elapsed: Math.floor(s.elapsed),
          shield: p.shieldTimer > 0,
          speed: p.speedTimer > 0,
          gameOver: s.gameOver,
        });
      }

      if (s.gameOver) {
        setHud(h => ({ ...h, gameOver: true }));
        if (onGameOverRef.current && !gameOverTimeoutRef.current) {
          gameOverTimeoutRef.current = setTimeout(() => {
            onGameOverRef.current?.(s.score);
            gameOverTimeoutRef.current = null;
          }, 1500);
        }
      }

      drawFrame(canvas, s, pausedRef.current);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      if (gameOverTimeoutRef.current) {
        clearTimeout(gameOverTimeoutRef.current);
        gameOverTimeoutRef.current = null;
      }
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup',   onKey);
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('mousedown', onMouse);
      window.removeEventListener('mouseup',   onMouse);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [initGame]);

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#000' }}>
      <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} />
      <TouchControls keysRef={keysRef} />

      {/* HUD */}
      {!hud.gameOver && (
        <div style={{
          position: 'fixed', top: 60, left: 16, zIndex: 500,
          display: 'flex', flexDirection: 'column', gap: 6,
          fontFamily: 'Courier New, monospace', color: '#fff', fontSize: 13,
          pointerEvents: 'none',
        }}>
          {/* Health bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: '#ff5577', width: 20 }}>❤️</span>
            <div style={{ width: 120, height: 10, background: '#333', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{
                width: `${(hud.hp / hud.maxHp) * 100}%`, height: '100%',
                background: hud.hp > 50 ? '#00ff88' : hud.hp > 25 ? '#ffaa00' : '#ff4444',
                transition: 'width 0.15s',
              }} />
            </div>
            <span style={{ color: '#aaa' }}>{Math.max(0, hud.hp)}/{hud.maxHp}</span>
          </div>
          {/* Ammo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 20 }}>🔫</span>
            <div style={{ width: 120, height: 10, background: '#333', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{
                width: `${(hud.ammo / hud.maxAmmo) * 100}%`, height: '100%',
                background: '#ffdd00',
              }} />
            </div>
            <span style={{ color: '#aaa' }}>{hud.ammo}</span>
          </div>
          {/* Active power-ups */}
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            {hud.shield && <span style={{ background: '#aa44ff44', border: '1px solid #aa44ff', borderRadius: 4, padding: '2px 6px' }}>🛡️ Shield</span>}
            {hud.speed  && <span style={{ background: '#00ccff44', border: '1px solid #00ccff', borderRadius: 4, padding: '2px 6px' }}>⚡ Speed</span>}
          </div>
        </div>
      )}

      {/* Top-right: score + time */}
      {!hud.gameOver && (
        <div style={{
          position: 'fixed', top: 60, right: 16, zIndex: 500,
          fontFamily: 'Courier New, monospace', color: '#fff', fontSize: 14,
          textAlign: 'right', pointerEvents: 'none',
        }}>
          <div style={{ color: '#00ffff', fontSize: 20, fontWeight: 'bold' }}>
            {hud.score.toLocaleString()}
          </div>
          <div style={{ color: '#888' }}>{formatTime(hud.elapsed)}</div>
        </div>
      )}

      {/* Restart button on game over */}
      {hud.gameOver && (
        <div style={{
          position: 'fixed', top: '60%', left: '50%', transform: 'translate(-50%, -50%)',
          zIndex: 1000, display: 'flex', gap: 16,
        }}>
          <button
            onClick={() => { initGame(); }}
            style={{
              padding: '12px 28px', fontSize: 18, fontFamily: 'Courier New',
              background: 'rgba(0,255,136,0.15)', border: '2px solid #00ff88',
              color: '#00ff88', borderRadius: 10, cursor: 'pointer',
            }}
          >
            🔄 PLAY AGAIN
          </button>
          <button
            onClick={() => router.push('/')}
            style={{
              padding: '12px 28px', fontSize: 18, fontFamily: 'Courier New',
              background: 'rgba(0,255,255,0.1)', border: '2px solid #00ffff',
              color: '#00ffff', borderRadius: 10, cursor: 'pointer',
            }}
          >
            🏠 HOME
          </button>
        </div>
      )}
    </div>
  );
}
