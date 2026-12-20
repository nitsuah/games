1	# Metrics
2	
3	> 🧭 [games](../README.md) · [Features](./FEATURES.md) · [Roadmap](./ROADMAP.md) · [Tasks](./TASKS.md) · [Changelog](./CHANGELOG.md) · **Metrics** <!-- nav -->
4	
5	## Docker-based E2E Test Workflow
6	
7	All Playwright E2E tests can be run in Docker:
8	
9	- Build E2E test image: `docker build --target test-e2e -t games-test-e2e .`
10	- Run all E2E tests: `docker run --rm -it games-test-e2e npm run test:e2e`
11	- All 8 E2E tests pass in Docker (as of last validation)
12	
13	## Core Metrics
14	
15	| Metric                | Value          | Notes                     |
16	| --------------------- | -------------- | ------------------------- |
17	| Code Coverage | 98.58% | Docker `npm run test:ci` (2026-09-24): statements 98.58%, branches 92.2%, functions 99.06%, lines 99.47%. Coverage now counts `.ts/.tsx` and `contexts/` (3,804 statements, up from 1,096) and includes audio, asteroid UI/weapons and the TS game components; only canvas/R3F render shells are excluded. CI enforces 85% thresholds. |
18	| Unit Tests | 1017 passing | 71/71 Jest suites pass in Docker (2026-09-24, coverage expansion). |
19	| E2E Tests             | 8 passing      | Based on the last validated Playwright Docker run; not rerun in this refresh. |
20	| Test Files            | 71             | Current `app/tests` file count. |
21	| Build Time            | TBD            | Pending current run measurement. |
22	| Bundle Size (JS)      | TBD            | Pending current build artifact analysis. |
23	| Lighthouse Score      | TBD            | Pending current Lighthouse run. |
24	
25	## Health
26	
27	| Metric                | Value      | Notes                     |
28	| --------------------- | ---------- | ------------------------- |
29	| Open Issues           | TBD        | Pull from current GitHub state during next metrics refresh. |
30	| Open PRs              | TBD        | Pull from current GitHub state during next metrics refresh. |
31	| Health Score          | TBD        | Replace self-rating with computed score source. |
32	| Last Updated | 2026-09-24 | Coverage expanded to TS/audio/UI; Docker unit coverage re-run. |
33	| Passing Unit Tests | 1017/1017 | All tests pass, and coverage thresholds pass (2026-09-24). |
34	| Deploy Success Rate   | TBD        | Pull from provider and CI history. |
35	
36	## Test Distribution
37	
38	| Test Group                | Count | Status     |
39	| ------------------------- | ----- | ---------- |
40	| Jest Test Suites          | 71    | ✅ Passing |
41	| Jest Tests                | 1017  | ✅ Passing |
42	| Playwright E2E Tests      | 8     | ✅ Last validated |
43	| **Current Unit Coverage** | **98.58% statements** | **✅ Above the 85% threshold; Docker `npm run test:ci` exits 0 (2026-09-24)** |
44	
45	## Docker-based Test & Coverage Workflow
46	
47	All unit tests and coverage can be run in Docker:
48	
49	- Build test image: `docker build --target test-unit -t games-test .`
50	- Run all unit tests with coverage: `docker run --rm -it games-test npm run test:coverage`
51	- All 1017 unit tests pass in Docker across 71 suites (2026-09-24, latest validation)
52	
53	Coverage (statements/branches/functions/lines): 98.58% / 92.2% / 99.06% / 99.47% (Docker, 2026-09-24, over 3,804 statements now that `.ts/.tsx`, audio and asteroid UI are counted). _History: 95.34% earlier the same day measured only 1,096 `.js/.jsx` statements._
54	
55	_History: 61.09% / 59.13% / 80.99% / 62.55% at the 2026-09-24 PMO audit, before the fix, while `TankGame.jsx` was counted untested. It was 95.41% / 87.66% / 93.77% / 96.87% before Tank Battle was added in #284._
56	
57	## Performance Metrics
58	
59	| Game           | FPS Avg | Load Time | Memory Usage |
60	| -------------- | ------- | --------- | ------------ |
61	| Asteroid       | 60      | ~1.2s     | ~80MB        |
62	| FPS            | 60      | ~1.5s     | ~95MB        |
63	| Breakout       | 60      | ~0.8s     | ~65MB        |
64	| Flappy         | 60      | ~0.5s     | ~50MB        |
65	| Pong           | 60      | ~0.4s     | ~45MB        |
66	| Snake          | 60      | ~0.4s     | ~45MB        |
67	| Space Invaders | 60      | ~0.6s     | ~60MB        |
68	| Memory Match   | N/A     | ~0.3s     | ~20MB        |
69	| Dodge Blocks   | 60      | ~0.3s     | ~20MB        |
71	
72	## Code Quality
73	
74	| Metric                | Value      | Target   | Status |
75	| --------------------- | ---------- | -------- | ------ |
76	| ESLint Errors         | 0          | 0        | ✅     |
77	| ESLint Warnings       | 0          | <5       | ✅     |
78	| TypeScript Errors     | 0          | 0        | ✅     |
79	| Prettier Violations   | 0          | 0        | ✅     |
80	| Outdated Dependencies | 13         | <15      | ⚠️     |
81	
82	## Accessibility
83	
84	| Metric                     | Score | Target | Status |
85	| -------------------------- | ----- | ------ | ------ |
86	| Lighthouse A11y Score      | 100   | >90    | ✅     |
87	| Keyboard Navigation        | ✅    | Full   | ✅     |
88	| Screen Reader Support      | ✅    | Basic  | ✅     |
89	| Color Contrast (WCAG)      | AAA   | AA     | ✅     |
90	
91	## Browser Compatibility
92	
93	| Browser              | Support | Tested |
94	| -------------------- | ------- | ------ |
95	| Chrome 120+          | ✅      | ✅     |
96	| Firefox 120+         | ✅      | ✅     |
97	| Safari 17+           | ✅      | ⚠️     |
98	| Edge 120+            | ✅      | ✅     |
99	| Mobile Safari        | ✅      | ✅     |
100	| Mobile Chrome        | ⚠️      | ⚠️     |
101	
102	**Legend**: ✅ Full Support | ⚠️ Partial/Untested | ❌ Not Supported
103	
104	The standalone games are covered on emulated iPhone 13 and Pixel 7 viewports in Chromium by `app/e2e/standalone-mobile.spec.js`; the Mobile Safari and Mobile Chrome rows still need real devices.
105	
106	## User Engagement (Production)
107	
108	| Metric                | Value      | Notes                        |
109	| --------------------- | ---------- | ---------------------------- |
110	| Active Users          | TBD        | Analytics not yet integrated |
111	| Avg Session Duration  | TBD        | Coming soon                  |
112	| Most Played Game      | TBD        | Coming soon                  |
113	| Bounce Rate           | TBD        | Coming soon                  |
114	
115	---
116	
117	**Last Updated**: September 24, 2026  
118	**Data Source**: Latest Docker Jest coverage run plus previously validated Playwright Docker results. Performance rows for Memory Match and Dodge Blocks are estimates (iframe-hosted standalone games; FPS column N/A for Memory Match as it is DOM-based).
119	
120	<!--
121	AGENT INSTRUCTIONS:
122	This file tracks project health metrics and performance indicators.
123	
124	1. **Update Frequency**: Update after significant changes, releases, or weekly reviews.
125	
126	2. **Metric Categories**:
127	   - Core Metrics: Overall project health (coverage, tests, build, bundle)
128	   - Test Distribution: Breakdown of test suites and their status
129	   - Performance: Game-specific FPS, load times, memory
130	   - Health: PR turnaround, issues, build success
131	   - Code Quality: Linting, type checking, dependencies
132	   - Accessibility: A11y scores and compliance
133	   - Browser Compatibility: Support matrix
134	
135	3. **How to Update**:
136	   - Run `npm run test:coverage` for coverage data
137	   - Check GitHub Actions for build times and test results
138	   - Use Chrome DevTools for performance metrics
139	   - Run `npm run lighthouse` for Lighthouse scores
140	   - Check `npm outdated` for dependency status
141	
142	4. **Accuracy**: Ensure values reflect actual current state from CI/CD outputs or local testing.
143	
144	5. **Trends**: Use ✅ (improving/good), → (stable), ⚠️ (needs attention), ❌ (critical)
145	
146	6. **Target Values**: Set realistic targets based on industry standards and project goals.
147	-->
148