// Emberdeep browser test: serves game/ locally, plays the real page in
// headless Chromium like a player would (title -> map -> battle -> play a
// card -> end turn), checks the staged screenshot scenes, and verifies
// the 390px phone layout. With --shots it also captures the four
// screenshots/ images at 1280x720.
// Run: node tests/browser-test.mjs [--shots]

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch {
  ({ chromium } = require(join(homedir(), 'workspace/arbiter-binbuddy/node_modules/playwright-core')));
}

const gameRoot = fileURLToPath(new URL('../game', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = join(gameRoot, normalize(path));
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const executablePath = join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) passed++;
  else { failed++; console.log(`FAIL: ${name} ${detail}`); }
}

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

// Title screen.
await page.goto(`${base}/index.html?seed=browser-test`, { waitUntil: 'networkidle' });
// With a seed the game goes straight to the map; check that first.
check('seeded run opens on the map', await page.locator('.map-node.reachable').count() >= 1);
check('map shows the boss', (await page.locator('.boss-node').innerText()).includes('Hollow King'));
check('top bar shows hp and gold', (await page.locator('#topbar').innerText()).includes('gold'));

// Enter the first room: a battle.
await page.locator('.map-node.reachable').first().click();
await page.waitForSelector('.hand .card');
check('battle deals a 5-card hand', await page.locator('.hand .card').count() === 5);
check('energy orb shows 3', (await page.locator('.energy-num').innerText()) === '3');
check('enemy intent badge visible', await page.locator('.intent').count() >= 1);
check('draw pile shows 5', (await page.locator('.pile').first().innerText()).includes('5'));
const enemyHpText = await page.locator('.enemies .hptext').first().innerText();
check('enemy hp bar readable', /\d+ \/ \d+/.test(enemyHpText), enemyHpText);

// Play the first affordable card; if it asks for a target, click an enemy.
const handBefore = await page.locator('.hand .card').count();
await page.locator('.hand .card:not(.card-unplayable)').first().click();
await page.waitForTimeout(150);
if (await page.locator('.combatant.targetable').count()) {
  await page.locator('.combatant.targetable').first().click();
  await page.waitForTimeout(150);
}
const handAfter = await page.locator('.hand .card').count();
check('playing a card shrinks the hand', handAfter === handBefore - 1, `${handBefore} -> ${handAfter}`);
const energyAfter = Number(await page.locator('.energy-num').innerText());
check('energy was spent', energyAfter < 3, `energy=${energyAfter}`);

// End the turn: hand refills, energy refills, turn advances.
await page.locator('.end-turn .btn').click();
await page.waitForTimeout(250);
check('hand redrawn to 5 after end turn', await page.locator('.hand .card').count() === 5);
check('energy refilled to 3', (await page.locator('.energy-num').innerText()) === '3');

// Deck overlay opens and closes.
await page.getByRole('button', { name: /Deck \(/ }).click();
await page.waitForSelector('.overlay .deck-grid .card');
check('deck overlay lists 10 cards', await page.locator('.overlay .deck-grid .card').count() === 10);
await page.locator('.overlay-close').click();
check('deck overlay closes', await page.locator('.overlay').count() === 0);

// Title screen (no seed).
await page.goto(`${base}/index.html`, { waitUntil: 'networkidle' });
check('title shows the game name', (await page.locator('h1').innerText()) === 'EMBERDEEP');
check('title explains intents', (await page.locator('.screen').innerText()).includes('Read the intent'));

// Staged screenshot scenes render the real game at its best.
const scenes = [
  ['battle', '.hand .card', 5, 'Aegis Slam'],
  ['map', '.map-node', 9, 'The road down'],
  ['reward', '.choice-row .card', 3, 'Draft'],
  ['boss', '.hand .card', 5, 'Hollow King'],
];
for (const [shot, selector, minCount, text] of scenes) {
  await page.goto(`${base}/index.html?shot=${shot}&seed=emberdeep-shot`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  const count = await page.locator(selector).count();
  check(`shot=${shot} renders ${selector}`, count >= minCount, `count=${count}`);
  check(`shot=${shot} mentions "${text}"`, (await page.locator('body').innerText()).includes(text));
}

// Phone width: 390px battle must fit and stay playable.
const phone = await browser.newPage({ viewport: { width: 390, height: 780 } });
phone.on('pageerror', (e) => errors.push(`phone: ${e}`));
await phone.goto(`${base}/index.html?shot=battle&seed=emberdeep-shot`, { waitUntil: 'networkidle' });
await phone.waitForTimeout(350);
const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('no horizontal overflow at 390px', overflow <= 1, `overflow=${overflow}`);
check('phone hand is playable', await phone.locator('.hand .card').count() === 5);
check('phone end-turn button visible', await phone.locator('.end-turn .btn').isVisible());
await phone.locator('.hand .card').first().click();
await phone.waitForTimeout(200);
check('phone card tap does something (target or play)',
  (await phone.locator('.combatant.targetable').count()) > 0
  || (await phone.locator('.hand .card').count()) === 4);

// Capture the submission screenshots from the staged scenes.
if (process.argv.includes('--shots')) {
  const shots = [
    ['1-battle.jpg', 'battle'],
    ['2-map.jpg', 'map'],
    ['3-reward.jpg', 'reward'],
    ['4-boss.jpg', 'boss'],
  ];
  for (const [name, shot] of shots) {
    await page.goto(`${base}/index.html?shot=${shot}&seed=emberdeep-shot`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const path = fileURLToPath(new URL(`../screenshots/${name}`, import.meta.url));
    await page.screenshot({ path, type: 'jpeg', quality: 84 });
    const info = await stat(path);
    console.log(`screenshot ${name}: ${info.size} bytes`);
    check(`${name} under 256 KiB`, info.size <= 262144, `${info.size}`);
  }
}

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(`\n${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
