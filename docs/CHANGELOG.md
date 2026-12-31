# Changelog

> 🧭 [games](../README.md) · [Features](./FEATURES.md) · [Roadmap](./ROADMAP.md) · [Tasks](./TASKS.md) · **Changelog** · [Metrics](./METRICS.md) <!-- nav -->

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- Security: updated ws to 8.23.4, js-yaml to 4.3.3 and glob to 15.0.20 to clear npm advisories.
- CI: a deliberately failing test must keep its trace, video and screenshot in the uploaded evidence (#481).
- Fix: in Dodge Blocks on phones the player and falling blocks stay on the board, and the on-screen buttons are bigger, match the arcade and fit beside or below it (#409).
- Tests: touch journeys for every game, a phone and desktop viewport matrix, and a deliberately failing test for checking failure evidence (#481).
- Fix: in Asteroid on touch screens, the movement and aim sticks, FIRE and RELOAD work again.
- Tests: a gameplay journey for every game, from a real mechanic and score change to game over or a win, with video kept on success and failure (#481).
- Fix: Asteroid shots now score, count toward combos and accuracy, and the run ends with the game over screen when health reaches zero.
- Fix: Asteroid music restarted during its fade-out no longer loses its drone or doubles its beat; paused power-up and wave timers are unaffected by system clock changes (#479).
- Fix: in Asteroid, pause now holds power-up, combo, wave and cooldown timers, collisions and weapon keys; a restart drops the last run's pending power-ups and wave; leaving stops the music (#479).
- Fix: leaving a game closes its audio (the canvas games no longer open a new audio context on every render); Breakout's wide-paddle power-up no longer runs out during pause; Pong's Play Again no longer reloads the page; score text is at least 14px, in a strip above the board on portrait phones (#479).
- Fix: Snake, Breakout and Space Invaders share one score display that scales with the board, so it no longer covers bricks or invaders or sits under the pause button in phone landscape. Space Invaders no longer clips the top of its board on portrait phones (#479).
- Fix: Snake on a narrow phone no longer hits the wall within a second of starting. It starts near the left wall and waits a second before first moving.
- Fix: phone landscape no longer cuts off the Breakout, Pong and Flappy Bird boards, and the Asteroid and Space Invaders touch controls sit on screen without overlapping the readouts.

- CI: Playwright now checks all nine games at five viewports and uploads an evidence bundle (HTML report, JUnit XML, and traces, videos and screenshots for failures) on every run (#481).
- Feature: Esc or P pauses and resumes every game, and the pause menu focuses Resume with a visible focus ring. Space Invaders restarts without reloading the page, input held into the pause menu no longer carries back into Snake or Space Invaders, Snake's board stays visible while paused, and quitting Asteroid no longer raises the browser's "leave site?" prompt  The menu shows icons on narrow phones and clears the notch and is centred again (#479).
- Tests: start-and-play journeys for Asteroid, Flappy Bird, Space Invaders and Tank Battle, so the nightly run covers every canvas and 3D game (#481).

- Dependencies: parse5 8.1.1 for the test browser environment, held back until now by jsdom.

- CI: run the test image as a non-root user and record why the sandboxed games need a wildcard message target.

- CI: pin GitHub Actions to commit SHAs, add a 7-day Dependabot cooldown, and clear the Semgrep findings in the audio logging, build scripts and embedded game frames.

- CI: bump the Playwright image pin to v1.66.1 to match the lockfile so the journeys and crawl workflows can find their browsers.
- Fix: Flappy Bird tap-to-flap now works on mobile by adding pointer event handlers to the canvas, preventing duplicate compatibility mouse events, and adding touch-action: none (#474).
- Fix: Pong serve direction now correctly goes toward the side that conceded a point (player serves to AI, AI serves to player) (#475).
- Refactor: split `app/tests/asteroid/_comp/Game/handleTargetHit.test.js` (664 lines) into `handleTargetHit-combo.test.js`, `handleTargetHit-fragments.test.js`, `handleTargetHit-alive-time.test.js`, and `handleTargetHit-popups.test.js` to resolve repo-health LoC limit (#485).
- Refactor: split `app/_components/home/ArcadeLayout.tsx` (661 lines) into `ArcadeStyles.tsx` (styled components) and `useArcadeClickSound.ts` (hook) to resolve repo-health LoC limit (#485).

- Security: update minimatch to ^11.0.13 to address all known vulnerabilities (GHSA-g3hv-75wg-m249, GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75, GHSA-3924-r96c-gp9w, GHSA-2mvf-44v5-7m6v, GHSA-49wm-jrhm-7jr8). deepmerge 4.3.1 already patched for GHSA-gcqx-w48m-w2h4.

- CI: bump the Playwright container image to v1.66.0 in the journeys and live-crawl workflows to match the pinned `@playwright/test` 1.66.0 (browser revision mismatch broke the nightly run).

- Fix: Breakout TRY AGAIN button now properly restarts the animation loop for a clean playable round by cancelling the pending animation frame before starting a new one and cancelling frames in effect cleanup.

- Feature: Asteroid now has full mobile twin-stick controls with orientation UX (landscape playable, portrait shows rotate prompt). Touch controls: left joystick for movement, right joystick for aim, FIRE button with hold-to-auto-fire, RELOAD button. Desktop pointer-lock and keyboard unchanged.

- Refactor: split `app/lib/asteroid/_comp/Game/Game.jsx` into modular hooks (`useTouchInput`, `useGameAudio`, `useKeyboardShortcuts`, `useGameEffects`, `useWaveCompletion`, `usePlayerCollision`); removed duplicate code blocks; fixed duplicate declarations; main file reduced ~760 → ~600 lines.

- Feature: Asteroid now has full mobile twin-stick controls with orientation UX (landscape playable, portrait shows rotate prompt). Touch controls: left joystick for movement, right joystick for aim, FIRE button with hold-to-auto-fire, RELOAD button. Desktop pointer-lock and keyboard unchanged.

- Refactor: move the canvas drawing helpers out of `app/lib/tank/TankGame.jsx` into `app/lib/tank/tankRenderer.js`; no behavior change.
- Docs: tick the shipped Memory Match best-score and Dodge Blocks touch-control items in ROADMAP; README no longer says the game tests are pending.
- Refactor: split `app/utils/audio/SoundManager.js` into modules by sound group (impact, power-up, weapon, celebration, heartbeat); same default export and methods, no behavior change.

- CI: add PR and weekly full-history Semgrep/Gitleaks scans through the pinned shared security workflow.
- Fix: MemoryMatch board height and card grid made responsive using split-move (#476).

- CI: add PR and weekly full-history Semgrep/Gitleaks scans through the pinned shared security workflow.
- Fix: MemoryMatch board height and card grid made responsive using split-move (#476).
- Security: updated the development tooling dependency `minimatch` past GHSA-p9q2-3w37-w9wr.
