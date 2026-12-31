# Testing the application

The Next.js application and its npm project live in `app/`. Run Node commands from that directory; there is no root-level npm project.

## Requirements

- Node.js 22 (CI currently uses 22.22.1).
- npm and the lockfile in `app/`.

## Local checks

From the repository root:

```sh
cd app
npm ci
npm run lint
npm run type-check
npm run test:ci --if-present
npm run build
```

The `test` script starts Jest in watch mode. Use `test:ci` for non-interactive CI execution; the workflow deliberately treats this script as optional.

## Browser end-to-end tests

CI installs Chromium and its system dependencies before running browser tests. After building the app, start the production server and run Playwright:

```sh
cd app
npx playwright install --with-deps chromium
NEXT_PUBLIC_E2E_HOOKS=1 npm run build
npm start -- -H 0.0.0.0
# In another terminal:
npx wait-on http://localhost:3000 --timeout 60000
npm run test:e2e
```

The journey suite is separate and uses `npm run test:journeys` with its dedicated Playwright configuration.

### Gameplay journeys

`app/e2e/journeys.spec.js` (desktop) and `app/e2e/journeys-touch.spec.js` (touch) each have one test per game, tagged `@journey` and `@feature:<game>`, grouped by viewport. Video is recorded whether a test passes or fails. Run one game with `npx playwright test journeys -g Snake`.

The desktop journeys play with keyboard and mouse to game over or a win, at 1365x768 and 1024x768.

| Game | Mechanic | State change | Ends with |
| --- | --- | --- | --- |
| Asteroid | aim and fire, then ram rocks | score | game over |
| Tank Battle | aim and fire shells | score | game over |
| Breakout | move the paddle | score | game over |
| Flappy Bird | flap through a pipe | score | game over |
| Pong | move the paddle | score | win |
| Snake | steer to food | score | game over |
| Space Invaders | move and fire | score | game over |
| Memory Match | flip cards | pairs, moves | win |
| Dodge Blocks | move to dodge | score | game over |

Test-only hook: the Asteroid journey aims from the game's own rock and camera positions. The app exposes them on `window.__journey` only when built with `NEXT_PUBLIC_E2E_HOOKS=1` and the page has defined that object first. Production builds do not set the variable.

The touch journeys use the on-screen controls a player would, on an emulated phone, and check one mechanic and its visible effect. They run at 390x844, 844x390 and 320x640; Asteroid only at 844x390, because it asks phones to rotate. They are Chromium only (touches are sent through its debugging protocol).

| Game | Touch control | Visible effect |
| --- | --- | --- |
| Asteroid | FIRE, both sticks, RELOAD | ammo, position, heading |
| Tank Battle | FIRE | ammo |
| Breakout | drag | paddle position |
| Flappy Bird | tap | bird rises |
| Pong | drag | paddle position |
| Snake | stick | snake turns |
| Space Invaders | stick, FIRE | ship position, score |
| Memory Match | tap cards | move count |
| Dodge Blocks | tap the board | player position |

Pause, resume, restart and the way home are covered for all nine games by `app/e2e/pause-restart-home.spec.js`.

### Coverage gaps

No automated journey covers these:

- Physical devices, and Safari's engine (apart from the standalone iPhone tests).
- Power-ups, level and wave progression, Space Invaders shields, the Asteroid settings menu.
- Memory Match's mismatch and best score, replaying after a Pong win, Breakout's TRY AGAIN after game over (#482).
- Sound and animation left running after leaving a game.
- Touch play through to game over, and Tank Battle's touch movement stick.
- Phone landscape layout beyond the play surface: on Flappy Bird's game-over panel, PLAY AGAIN can sit below the screen at 844x390.

### Viewport matrix

`app/e2e/responsive.spec.js` loads and starts all nine games at five viewports and checks that the play surface is on screen and not covered. It is a layout smoke check, not a gameplay journey.

| Viewport | Size | Touch emulation |
| --- | --- | --- |
| Desktop | 1365x768 | no |
| Laptop | 1024x768 | no |
| Phone portrait | 390x844 | yes |
| Phone landscape | 844x390 | yes |
| Narrow phone | 320x640 | yes |

Asteroid is landscape only on touch screens, so in portrait the check is for its rotate prompt.

It also checks that the board fits the viewport height and that the Asteroid touch controls are fully on screen.

Gameplay, pause, restart and game over are the journeys' and the pause spec's job, above.

### Evidence from CI

Each CI run uploads an `e2e-evidence-<run>-<attempt>` artifact, kept 14 days, linked from the job summary, whether the tests passed or not:

- `playwright-report/`: HTML report, with instruction and in-play screenshots for each game and viewport. Open with `npx playwright show-report <unzipped>/playwright-report`.
- `test-results/junit.xml`: machine-readable results.
- `test-results/<test>/`: trace, video and screenshot for failed attempts (retries get their own folder). Open a trace with `npx playwright show-trace trace.zip`.

A test that fails on purpose (`app/e2e/evidence-demo.spec.js`, writing to `test-results-demo/`) shows that failure evidence is kept. `app/scripts/check-evidence-demo.sh` runs it and fails if the trace, video or screenshot is missing. CI runs it after the E2E tests and uploads its output as `test-results-demo/`, with `app/e2e/EVIDENCE.md` as the artifact's index.

## Other checks

- `npm run format:check` checks formatting.
- `node scripts/contrast-check.js` runs the color-contrast check used by CI; that workflow step is non-blocking.
- `npm run lighthouse` runs the project's Lighthouse helper. CI also has a separate performance-audit job. Lighthouse is a performance/accessibility audit, not a substitute for unit or E2E correctness tests.

Do not update visual baselines as part of routine test execution. Change them only when an intentional UI change has been reviewed.
