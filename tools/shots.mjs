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
  localStorage.setItem('rp.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, lang: 'en' }));
});
await page.reload();
await page.waitForTimeout(2500);
await shot('01-menu');

await page.getByText('Bestiary').click();
await page.waitForTimeout(2500);
await shot('02-gallery');
await page.locator('.corner-back').click();
await page.waitForTimeout(1000);

await page.getByText('Single Player vs AI').click();
await page.waitForTimeout(1500);
await shot('03-setup');
await page.getByText('Start Adventure').click();
await page.locator('.cinematic').waitFor();
await page.waitForTimeout(2500);
await shot('14-intro');
await page.locator('.cinematic').waitFor({ state: 'detached', timeout: 60000 });
await page.waitForTimeout(400);
await shot('15-ceremony');
await page.locator('.round-card').waitFor({ timeout: 30000 }).catch(() => undefined);
await page.waitForTimeout(500);
await shot('16-round1');
await page.locator('.coach').waitFor({ timeout: 30000 }).catch(() => undefined);
await page.waitForTimeout(400);
await shot('17-coach');
await page.locator('.coach .btn').click().catch(() => undefined);
await page.waitForTimeout(800);
await shot('04-board');

const look = () =>
  page.evaluate(() => {
    const q = (sel) => !!document.querySelector(sel);
    return {
      coach: q('.coach'),
      battle: q('.battle-overlay'),
      reveal: q('.reveal'),
      hit: q('.fx3d'),
      result: q('.battle-result'),
      card: q('.init-card'),
      cmd: q('.cmd:not([disabled])'),
      town: q('.town-head'),
      dice: q('.dice-steps'),
      dest: q('.dest-chip'),
    };
  });
const act = (what) =>
  page.evaluate((what) => {
    const first = (sel) => document.querySelector(sel);
    const byText = (labels) => [...document.querySelectorAll('button:not([disabled])')].find((b) => labels.some((l) => b.textContent.includes(l)));
    const el =
      what === 'coach' ? first('.coach .btn')
      : what === 'card' ? first('.init-card')
      : what === 'cmd' ? first('.cmd:not([disabled])')
      : what === 'leave' ? byText(['Leave town'])
      : what === 'roll' ? byText(['Roll Dice'])
      : what === 'dest' ? first('.dest-chip.monster') ?? first('.dest-chip')
      : byText(['End Turn', 'Leave them be', 'Forgive']);
    el?.click();
    return !!el;
  }, what);

for (let i = 0; i < 400 && taken.size < 17; i++) {
  await page.waitForTimeout(350);
  const s = await look();
  if (s.coach) {
    await act('coach');
    continue;
  }
  if (s.battle) {
    if (s.reveal) await shot('09-battle-reveal');
    if (s.hit) await shot('10-battle-hit');
    if (s.result) await shot('11-battle-result');
    if (s.card) {
      if (!taken.has('07-battle-cards')) await page.waitForTimeout(800);
      await shot('07-battle-cards');
      await act('card');
    } else if (s.cmd) {
      if (!taken.has('08-battle-commands')) await page.waitForTimeout(800);
      await shot('08-battle-commands');
      await act('cmd');
    }
    continue;
  }
  if (s.town) {
    await shot('12-town');
    await page.keyboard.press('i');
    await page.waitForTimeout(1200);
    await shot('13-status');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await act('leave');
    continue;
  }
  if (s.dice) await shot('05-dice');
  if (await act('roll')) continue;
  if (s.dest) {
    await shot('06-move');
    await act('dest');
    continue;
  }
  await act('other');
}

const canvases = await page.evaluate(() => document.querySelectorAll('canvas').length);
await page.goto(`${url}/?seed=7&scene=results`);
await page.waitForTimeout(8000);
await shot('18-ending');
const endCanvases = await page.evaluate(() => document.querySelectorAll('canvas').length);
console.log(`results canvases: ${endCanvases}`);
console.log(`shots: ${taken.size}, canvases on board: ${canvases}, console errors: ${errors.length}`);
for (const e of errors.slice(0, 10)) console.log('  error:', e);
await browser.close();
