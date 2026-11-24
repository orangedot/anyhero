import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SCREENSHOTS_DIR = process.env.SCREENSHOTS_OUT
  ? path.resolve(ROOT_DIR, process.env.SCREENSHOTS_OUT)
  : path.join(ROOT_DIR, 'screenshots');

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';

async function isReachable(url, timeoutMs = 1500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function ensureLocalServer() {
  let parsed;
  try {
    parsed = new URL(BASE_URL);
  } catch {
    return null;
  }
  if (!['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
    return null;
  }
  if (await isReachable(BASE_URL)) {
    return null;
  }

  const port = Number(parsed.port || 7777);
  console.log(`Starting local Vite server on ${parsed.origin}...`);
  const server = await createServer({
    server: { port, strictPort: true }
  });
  await server.listen();

  for (let attempt = 0; attempt < 40; attempt++) {
    if (await isReachable(BASE_URL)) return server;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  await server.close();
  throw new Error(`Vite server started but ${BASE_URL} never became reachable.`);
}

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome'
].filter(Boolean);

function findBrowserExecutable() {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('No Chrome/Chromium executable found. Set CHROME_PATH=/path/to/chrome.');
}


async function selectRandomSong(page, desktop) {
  // "Random Jam" is the last built-in song, so it is not in the first 25
  // visible chips after the imported catalog. Filter for it first.
  const search = page.locator('.folio-search-input');
  if (await search.count()) {
    await search.fill('Random Jam');
    await page.waitForTimeout(250);
  }
  const selector = desktop
    ? '.song-list-item[data-song-id="random"]'
    : '.song-chip[data-song-id="random"]';
  await page.waitForSelector(selector, { timeout: 8000 });
  await page.click(selector);
}

const VIEWPORTS = [
  { name: 'small-phone', width: 360, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: 'big-phone', width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: 'tablet', width: 768, height: 1024, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: '2k-screen', width: 2560, height: 1440, deviceScaleFactor: 1, isMobile: false, hasTouch: false }
];

async function assertScreenInvariants(page, vp, screenName) {
  const report = await page.evaluate((vpWidth) => {
    const doc = document.documentElement;
    const issues = [];

    if (doc.scrollWidth > doc.clientWidth) {
      issues.push(`horizontal overflow ${doc.scrollWidth} > ${doc.clientWidth}`);
    }

    const openDialogs = Array.from(document.querySelectorAll('dialog[open]'));
    for (const dlg of openDialogs) {
      const r = dlg.getBoundingClientRect();
      if (r.left < -1 || r.right > window.innerWidth + 1) {
        issues.push(`dialog outside viewport [${r.left.toFixed(1)}, ${r.right.toFixed(1)}] vs 0..${window.innerWidth}`);
      }
      const isBottomSheetOnMobile = dlg.classList.contains('is-sheet') && vpWidth < 640;
      if (!isBottomSheetOnMobile) {
        const centerDiff = Math.abs((r.left + r.right) / 2 - window.innerWidth / 2);
        if (centerDiff > 4) {
          issues.push(`dialog not centered (delta=${centerDiff.toFixed(1)}px)`);
        }
      }
      const children = dlg.querySelectorAll('button, input, select');
      for (const el of children) {
        const cr = el.getBoundingClientRect();
        if (cr.width === 0 || cr.height === 0) continue;
        if (cr.right > r.right + 2 || cr.left < r.left - 2) {
          issues.push(`child clipped inside dialog (${el.tagName}.${el.className}: ${cr.right.toFixed(1)} > ${r.right.toFixed(1)})`);
          break;
        }
      }
    }

    const stampEl = document.querySelector('.studio-seal-stamp');
    const themeBtnEl = document.querySelector('.theme-toggle-btn');
    if (stampEl && themeBtnEl) {
      const stampRect = stampEl.getBoundingClientRect();
      const themeBtnRect = themeBtnEl.getBoundingClientRect();
      if (stampRect.width > 0 && themeBtnRect.width > 0 && stampRect.right + 4 > themeBtnRect.left) {
        issues.push(`topbar overlap: .studio-seal-stamp right (${stampRect.right.toFixed(1)}) overlaps .theme-toggle-btn left (${themeBtnRect.left.toFixed(1)})`);
      }
      const hankoSvg = stampEl.querySelector('.hanko-seal-svg');
      if (!hankoSvg || hankoSvg.getBoundingClientRect().width < 12) {
        issues.push('missing or collapsed .hanko-seal-svg inside .studio-seal-stamp');
      }
    }

    const waterCanvas = document.querySelector('.suminagashi-water-canvas');
    if (waterCanvas) {
      const sumi = window.__suminagashiState;
      if (!sumi || !sumi.rendered || sumi.ringsCount < 1) {
        issues.push('Suminagashi mathematical water canvas did not render rings');
      }
    }

    const colophonEl = document.querySelector('.workbench-colophon-strip');
    if (colophonEl && vpWidth >= 1120) {
      const cr = colophonEl.getBoundingClientRect();
      if (cr.width === 0 || cr.height === 0) {
        issues.push('colophon strip not visible on wide workbench viewport');
      }
      const mainEl = document.querySelector('.menu-workspace, .tuner-shell');
      if (mainEl) {
        const mr = mainEl.getBoundingClientRect();
        if (mr.right > cr.left - 6) {
          issues.push(`colophon strip overlaps workspace (${mr.right.toFixed(1)} > ${cr.left.toFixed(1)})`);
        }
      }
    }

    return {
      overflowX: doc.scrollWidth > doc.clientWidth,
      issues,
      sceneBounds: window.__kalimbaSceneBounds || null
    };
  }, vp.width);

  if (screenName === '08-play-active' && report.sceneBounds) {
    const { leftX, rightX, laneCount } = report.sceneBounds;
    if (leftX < -0.98 || rightX > 0.98) {
      report.issues.push(`3D lanes clipped on ${vp.name}: leftX=${leftX.toFixed(2)}, rightX=${rightX.toFixed(2)} (${laneCount} lanes)`);
    }
  }

  return report;
}

const ONLY_VIEWPORTS = process.env.ONLY_VIEWPORTS ? process.env.ONLY_VIEWPORTS.split(',') : null;
const ONLY_SCREENS = process.env.ONLY_SCREENS ? process.env.ONLY_SCREENS.split(',') : null;
const SKIP_LIGHT = process.env.SKIP_LIGHT === '1';

async function captureAllForViewport(browser, vp) {
  const shouldSnap = (name) => !ONLY_SCREENS || ONLY_SCREENS.includes(name);
  const onlyTuner = ONLY_SCREENS && ONLY_SCREENS.every(s => s.startsWith('06'));
  const outDir = path.join(SCREENSHOTS_DIR, vp.name);
  fs.mkdirSync(outDir, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    colorScheme: 'dark',
    permissions: ['microphone']
  });

  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  const results = [];
  const snap = async (filename) => {
    if (!shouldSnap(filename)) return;
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(outDir, `${filename}.png`) });
    const inv = await assertScreenInvariants(page, vp, filename);
    results.push({ viewport: vp.name, screen: filename, ...inv });
  };

  const isDesktopLayout = vp.width >= 768;

  try {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('.menu-overlay', { timeout: 15000 });
    await page.waitForTimeout(500);

    // 1. Main Menu
    await snap('01-menu');

    // 2. Model Selector Sheet/Modal
    await page.click('.menu-model-picker-btn');
    await page.waitForSelector('dialog[open].is-sheet', { timeout: 5000 });
    await snap('02-model-selector');
    await page.click('dialog[open].is-sheet .btn-icon[aria-label="Close"]');
    await page.waitForTimeout(150);

    // 3. Song Library Modal (all 4 tabs)
    await page.click('.menu-link-btn');
    await page.waitForSelector('dialog[open].song-library-card', { timeout: 5000 });
    await snap('03-song-library');
    await page.click('.dialog-tab-pill:has-text("Community")');
    await snap('03b-song-library-community');
    await page.click('.dialog-tab-pill:has-text("Archive.org")');
    await snap('03c-song-library-archive');
    await page.click('.dialog-tab-pill:has-text("Import MIDI")');
    await snap('03d-song-library-upload');
    await page.click('dialog[open].song-library-card .btn-icon[aria-label="Close"]');
    await page.waitForTimeout(150);

    // 4. Global Player Board (Community + Shared Songs tab)
    if (isDesktopLayout) {
      await page.click('.top-nav-pill:has-text("Community")');
    } else {
      await page.click('.bottom-nav-item:has-text("Community")');
    }
    await page.waitForSelector('dialog[open].playerboard-card', { timeout: 5000 });
    await snap('04-community');
    await page.click('.dialog-tab-pill:has-text("Shared Songs")');
    await snap('04b-community-songs');
    await page.click('dialog[open].playerboard-card .btn-icon[aria-label="Close"]');
    await page.waitForTimeout(150);

    // 5. Avatar & Profile Creator
    if (isDesktopLayout) {
      await page.click('.user-profile-badge-btn');
    } else {
      await page.click('.bottom-nav-item:has-text("Profile")');
    }
    await page.waitForSelector('dialog[open].avatar-creator-card', { timeout: 5000 });
    await snap('05-profile-avatar');
    await page.click('dialog[open].avatar-creator-card .btn-icon[aria-label="Close"]');
    await page.waitForTimeout(150);

    // 6. Tuning Dojo (Standard + Custom Tine Builder)
    if (isDesktopLayout) {
      await page.click('.top-nav-pill:has-text("Tune")');
    } else {
      await page.click('.bottom-nav-item:has-text("Tune")');
    }
    await page.waitForSelector('.tuner-overlay', { timeout: 5000 });
    await page.click('.kalimba-tine-wrapper:nth-child(1)');
    await page.waitForTimeout(160);
    await page.click('.kalimba-tine-wrapper:nth-child(3)');
    await page.waitForTimeout(160);
    await page.click('.kalimba-tine-wrapper:nth-child(5)');
    await snap('06-tuning-dojo');
    await page.click('.tuner-model-trigger-btn');
    await page.waitForSelector('dialog[open].is-sheet', { timeout: 5000 });
    await page.click('.model-card-item:has-text("Custom Setup")');
    await page.waitForSelector('.custom-editor-panel', { timeout: 5000 });
    await snap('06b-tuning-custom');
    // Restore default Hokema B9 before gameplay
    await page.click('.tuner-model-trigger-btn');
    await page.waitForSelector('dialog[open].is-sheet', { timeout: 5000 });
    await page.click('.model-card-item:has-text("Hokema B9")');
    await page.waitForTimeout(150);
    await page.click('.tuner-exit-btn');
    await page.waitForSelector('.menu-overlay', { timeout: 5000 });

    // 7. Play Mode: Ready Countdown (3-2-1)
    await selectRandomSong(page, isDesktopLayout);
    await page.click('.menu-play-btn');
    await page.waitForSelector('.ready-overlay', { timeout: 5000 });
    await snap('07-play-ready');

    // 8. Play Mode: Active Gameplay HUD
    await page.waitForSelector('.ready-overlay', { state: 'detached', timeout: 7000 });
    await page.waitForTimeout(450);
    await snap('08-play-active');

    // 9. Play Mode: Paused Sheet
    await page.click('.hud-pause-btn');
    await page.waitForSelector('dialog[open].pause-sheet', { timeout: 5000 });
    await snap('09-play-paused');

    // 10. Game Finished / Summary Screen
    await page.evaluate(() => {
      const state = window.__kalimbaGameStore?.getState();
      const notes = state?.currentSong?.notes || [];
      const hits = new Set(notes.slice(0, Math.round(notes.length * 0.88)).map(n => n.id));
      window.__kalimbaGameStore?.setState({
        isPlaying: false,
        gameState: 'summary',
        score: 11250,
        maxCombo: 18,
        hitNotes: hits
      });
    });
    await page.waitForSelector('.summary-overlay', { timeout: 5000 });
    await page.waitForTimeout(1100);
    await snap('10-game-finished');
  } finally {
    await context.close();
  }

  return { viewport: vp.name, results, pageErrors };
}

async function captureLightPreviews(browser) {
  const outDir = path.join(SCREENSHOTS_DIR, 'light-preview');
  fs.mkdirSync(outDir, { recursive: true });

  const configs = [
    { name: 'big-phone', width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    { name: '2k-screen', width: 2560, height: 1440, deviceScaleFactor: 1, isMobile: false, hasTouch: false }
  ];

  const results = [];
  for (const vp of configs) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.deviceScaleFactor,
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      colorScheme: 'light',
      permissions: ['microphone']
    });
    const page = await context.newPage();
    try {
      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForSelector('.menu-overlay', { timeout: 15000 });
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(outDir, `${vp.name}-menu.png`) });
      results.push({ file: `${vp.name}-menu.png`, ...(await assertScreenInvariants(page, vp, 'menu')) });

      if (vp.width >= 768) {
        await page.click('.top-nav-pill:has-text("Tune")');
      } else {
        await page.click('.bottom-nav-item:has-text("Tune")');
      }
      await page.waitForSelector('.tuner-overlay', { timeout: 5000 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(outDir, `${vp.name}-tuner.png`) });
      results.push({ file: `${vp.name}-tuner.png`, ...(await assertScreenInvariants(page, vp, 'tuner')) });

      if (vp.name === '2k-screen') {
        await page.click('.tuner-exit-btn');
        await page.waitForSelector('.menu-overlay', { timeout: 5000 });
        await selectRandomSong(page, true);
        await page.click('.menu-play-btn');
        await page.waitForSelector('.ready-overlay', { state: 'detached', timeout: 7000 });
        await page.waitForTimeout(450);
        await page.screenshot({ path: path.join(outDir, '2k-play.png') });
        results.push({ file: '2k-play.png', ...(await assertScreenInvariants(page, vp, '08-play-active')) });
      }
    } finally {
      await context.close();
    }
  }
  return results;
}

async function main() {
  const executablePath = findBrowserExecutable();
  console.log(`Using browser: ${executablePath}`);
  console.log(`Target URL: ${BASE_URL}`);

  const devServer = await ensureLocalServer();

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--enable-webgl',
      '--ignore-gpu-blocklist'
    ]
  });

  try {
    let allIssues = [];
    const targetViewports = ONLY_VIEWPORTS
      ? VIEWPORTS.filter(v => ONLY_VIEWPORTS.includes(v.name))
      : VIEWPORTS;
    for (const vp of targetViewports) {
      console.log(`\nCapturing ${vp.name} (${vp.width}x${vp.height})...`);
      const report = await captureAllForViewport(browser, vp);
      for (const r of report.results) {
        const flag = r.issues.length > 0 ? `ISSUES: ${r.issues.join('; ')}` : 'OK';
        console.log(`  - ${r.screen}.png [${flag}]`);
        if (r.issues.length > 0) allIssues.push({ ...r });
      }
      if (report.pageErrors.length > 0) {
        console.log('  ! Page errors:', report.pageErrors);
        allIssues.push({ viewport: vp.name, screen: 'pageerror', issues: report.pageErrors });
      }
    }

    if (!SKIP_LIGHT) {
      console.log('\nCapturing Warm Light Studio previews...');
      const lightResults = await captureLightPreviews(browser);
      for (const lr of lightResults) {
        const flag = lr.issues.length > 0 ? `ISSUES: ${lr.issues.join('; ')}` : 'OK';
        console.log(`  - light-preview/${lr.file} [${flag}]`);
        if (lr.issues.length > 0) allIssues.push(lr);
      }
    }

    if (allIssues.length > 0) {
      console.error('\nFailed layout/runtime assertions:', JSON.stringify(allIssues, null, 2));
      process.exitCode = 1;
    } else {
      console.log(`\nAll screenshots verified and saved under ${SCREENSHOTS_DIR}`);
    }
  } finally {
    await browser.close();
    if (devServer) await devServer.close();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
