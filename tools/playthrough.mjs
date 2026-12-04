import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const rounds = process.argv[2] ?? '12';
const url = process.env.SHOTS_URL ?? 'http://localhost:5180';
const seed = process.env.SHOTS_SEED ?? '424242';

function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const root = join(homedir(), 'AppData', 'Local', 'ms-playwright');
  const alt = join(homedir(), '.cache', 'ms-playwright');
  for (const base of [root, alt]) {
    if (!existsSync(base)) continue;
    const dirs = readdirSync(base).filter((d) => d.startsWith('chromium-')).sort().reverse();
    for (const d of dirs) {
      for (const exe of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) {
        const p = join(base, d, exe);
        if (existsSync(p)) return p;
      }
    }
  }
  throw new Error('Chromium not found: set CHROMIUM_PATH or run "npx playwright install chromium"');
}

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const has = async (sel) => (await page.locator(sel).count()) > 0;
const t0 = Date.now();
await page.goto(`${url}/?seed=${seed}`);
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('rp.settings', JSON.stringify({ music: 0, sfx: 0, speed: 2, quality: 'low', aiBattles: 'skip' }));
});
await page.reload();
await page.waitForTimeout(2000);
await page.getByText('Single Player vs AI').click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: rounds, exact: true }).click().catch(() => undefined);
await page.getByText('Start Adventure').click();
await page.waitForTimeout(2000);
await page.keyboard.down('f');
let canvasMax = 0;
let battles = 0;
let done = false;
for (let i = 0; i < 6000; i++) {
  await page.waitForTimeout(150);
  canvasMax = Math.max(canvasMax, await page.evaluate(() => document.querySelectorAll('canvas').length));
  if (await has('.results, .results-screen')) {
    done = true;
    break;
  }
  if (await has('.battle-overlay')) {
    const card = page.locator('.init-card').first();
    if (await card.count()) {
      battles++;
      await card.click().catch(() => undefined);
      continue;
    }
    const cmds = page.locator('.cmd:not([disabled])');
    const n = await cmds.count();
    if (n) await cmds.nth(Math.floor(Math.random() * n)).click().catch(() => undefined);
    continue;
  }
  if (await has('.town')) {
    await page.getByText('Leave town').click({ timeout: 2000 }).catch(() => undefined);
    continue;
  }
  if (await page.getByText('Roll Dice').count()) {
    await page.getByText('Roll Dice').first().click().catch(() => undefined);
    continue;
  }
  const dest = page.locator('.btn.dest');
  if (await dest.count()) {
    await dest.nth(Math.floor(Math.random() * (await dest.count()))).click().catch(() => undefined);
    continue;
  }
  for (const label of ['End Turn', 'Leave them be', 'Forgive', 'Take gold', 'OK', 'Continue']) {
    const b = page.getByText(label, { exact: false });
    if (await b.count()) {
      await b.first().click().catch(() => undefined);
      break;
    }
  }
}
const real = errors.filter((e) => !e.includes('404'));
console.log(`playthrough: finished=${done} rounds=${rounds} battles=${battles} maxCanvases=${canvasMax} errors=${real.length} time=${Math.round((Date.now() - t0) / 1000)}s`);
for (const e of real.slice(0, 10)) console.log('  error:', e);
await browser.close();
process.exit(done && real.length === 0 && canvasMax <= 1 ? 0 : 1);
