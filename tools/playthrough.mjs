import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const rounds = process.argv[2] ?? '8';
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
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const has = async (sel) => (await page.locator(sel).count()) > 0;
const t0 = Date.now();
await page.goto(`${url}/?seed=${seed}`);
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('rp.settings', JSON.stringify({ music: 0, sfx: 0, speed: 2, quality: 'low', aiBattles: 'skip', lang: 'en', tips: false }));
  localStorage.setItem('rp.seenIntro', '1');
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
let last = '';
let lastChange = Date.now();
const deadline = Date.now() + Number(process.env.PLAY_MINUTES ?? 40) * 60000;
while (Date.now() < deadline) {
  await page.waitForTimeout(250);
  const r = await page.evaluate(() => {
    const q = (sel) => document.querySelector(sel);
    const all = (sel) => [...document.querySelectorAll(sel)];
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const byText = (labels) => all('button:not([disabled])').find((b) => labels.some((l) => b.textContent.includes(l)));
    const out = { canvases: all('canvas').length, top: q('.topbar')?.textContent?.slice(0, 30) ?? '', act: '' };
    if (q('.results-screen')) return { ...out, act: 'done' };
    const coach = q('.coach .btn');
    if (coach) return coach.click(), { ...out, act: 'coach' };
    if (q('.battle-overlay')) {
      const card = q('.init-card');
      if (card) return card.click(), { ...out, act: 'card' };
      const cmds = all('.cmd:not([disabled])');
      if (cmds.length) return pick(cmds).click(), { ...out, act: 'cmd' };
      return { ...out, act: 'battle-wait' };
    }
    if (q('.town-head')) {
      const leave = byText(['Leave town']);
      if (leave) return leave.click(), { ...out, act: 'town' };
    }
    const roll = byText(['Roll Dice']);
    if (roll) return roll.click(), { ...out, act: 'roll' };
    const dest = all('.dest-chip');
    if (dest.length) return pick(dest).click(), { ...out, act: 'move' };
    const other = byText(['End Turn', 'Leave them be', 'Forgive', 'Take gold', 'OK', 'Continue']);
    if (other) return other.click(), { ...out, act: 'other' };
    return { ...out, act: 'wait' };
  });
  canvasMax = Math.max(canvasMax, r.canvases);
  if (r.act === 'card') battles++;
  if (r.act === 'done') {
    done = true;
    break;
  }
  const sig = r.top + r.act;
  if (sig !== last) {
    last = sig;
    lastChange = Date.now();
    if (process.env.PLAY_DEBUG) console.log(Math.round((Date.now() - t0) / 1000) + 's', r.top, r.act);
  } else if (Date.now() - lastChange > 120000) {
    console.log('stuck at', r.top, r.act);
    break;
  }
}
const real = errors.filter((e) => !e.includes('404'));
console.log(`playthrough: finished=${done} rounds=${rounds} battles=${battles} maxCanvases=${canvasMax} errors=${real.length} time=${Math.round((Date.now() - t0) / 1000)}s`);
for (const e of real.slice(0, 10)) console.log('  error:', e);
await browser.close();
process.exit(done && real.length === 0 && canvasMax <= 1 ? 0 : 1);
