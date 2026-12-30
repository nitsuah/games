// Fails on purpose, to prove CI keeps failure evidence. Skipped unless EVIDENCE_DEMO=1;
// scripts/check-evidence-demo.sh runs it and checks what it left behind (#481).
const { test, expect } = require('@playwright/test');
const { startGame } = require('./helpers');

test('evidence demo: this test fails on purpose (Snake, desktop 1365x768)', async ({ page }) => {
  test.skip(process.env.EVIDENCE_DEMO !== '1', 'runs only from the evidence check');
  await page.setViewportSize({ width: 1365, height: 768 });
  await page.goto('/snake');
  await startGame(page);
  await expect(page.getByText('this text is never on the page')).toBeVisible({ timeout: 2000 });
});
