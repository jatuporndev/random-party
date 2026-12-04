import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const phase = process.argv[2] ?? 'current';
const url = process.env.SHOTS_URL ?? 'http://localhost:5180';
const seed = process.env.SHOTS_SEED ?? '424242';
const out = join('docs', 'shots', phase);
mkdirSync(out, { recursive: true });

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

const taken = new Set();
async function shot(name) {
  if (taken.has(name)) return;
  taken.add(name);
  await page.screenshot({ path: join(out, `${name}.png`) });
  console.log('shot', name);
}
const has = async (sel) => (await page.locator(sel).count()) > 0;

await page.goto(`${url}/?seed=${seed}`);
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('rp.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1 }));
});
await page.reload();
await page.waitForTimeout(2500);
await shot('01-menu');

await page.getByText('Bestiary').click();
await page.waitForTimeout(2500);
await shot('02-gallery');
await page.getByText('Back').first().click();
await page.waitForTimeout(1000);

await page.getByText('Single Player vs AI').click();
await page.waitForTimeout(1500);
await shot('03-setup');
await page.getByText('Start Adventure').click();
await page.waitForTimeout(3000);
await shot('04-board');

for (let i = 0; i < 300 && taken.size < 12; i++) {
  await page.waitForTimeout(350);
  if (await has('.battle-overlay')) {
    if (await has('.reveal')) await shot('09-battle-reveal');
    if (await has('.fx-num')) await shot('10-battle-hit');
    if (await has('.battle-result')) await shot('11-battle-result');
    const card = page.locator('.init-card').first();
    if (await card.count()) {
      await shot('07-battle-cards');
      await card.click();
      continue;
    }
    const cmd = page.locator('.cmd:not([disabled])').first();
    if (await cmd.count()) {
      await shot('08-battle-commands');
      await cmd.click();
    }
    continue;
  }
  if (await has('.town')) {
    await shot('12-town');
    await page.getByText('Leave town').click({ timeout: 3000 }).catch(() => undefined);
    continue;
  }
  if (await has('.dice-wrap.landed')) await shot('05-dice');
  if (await page.getByText('Roll Dice').count()) {
    await page.keyboard.press('Space');
    continue;
  }
  const dest = page.locator('.btn.dest');
  if (await dest.count()) {
    await shot('06-move');
    const monster = page.locator('.btn.dest.monster');
    await ((await monster.count()) ? monster.first() : dest.first()).click();
    continue;
  }
  for (const label of ['End Turn', 'Leave them be', 'Forgive']) {
    const b = page.getByText(label);
    if (await b.count()) {
      await b.first().click();
      break;
    }
  }
}

const canvases = await page.evaluate(() => document.querySelectorAll('canvas').length);
console.log(`shots: ${taken.size}, canvases on board: ${canvases}, console errors: ${errors.length}`);
for (const e of errors.slice(0, 10)) console.log('  error:', e);
await browser.close();
