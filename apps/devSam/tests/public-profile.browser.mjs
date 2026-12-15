import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const base = 'http://127.0.0.1:3100';
const output = process.env.SCREENSHOT_DIR || 'profile-screenshots';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      reducedMotion: 'reduce',
      deviceScaleFactor: 1,
    });
    // Only the local production build is under test. No third-party
    // browser requests, telemetry or real integrations are necessary.
    await context.route('**/*', (route) =>
      new URL(route.request().url()).origin === base
        ? route.continue()
        : route.abort()
    );
    const page = await context.newPage();
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const nextData = JSON.parse(
      await page.locator('#__NEXT_DATA__').textContent()
    );
    const profile = nextData.props.pageProps.publicProfile;
    assert.ok(profile?.contributions && profile?.npm);
    const { contributions, npm } = profile;
    const total = contributions.total.toLocaleString('en-US');
    const hero = page.locator('#home');
    const counter = hero.locator('[data-count]').last();
    assert.equal(
      await counter.getAttribute('data-count'),
      String(contributions.total)
    );
    assert.equal((await counter.textContent()).trim(), total);
    const graph = page.locator('#career [data-graph]');
    await graph.waitFor({ state: 'visible' });
    assert.ok((await graph.getAttribute('aria-label')).includes(total));
    assert.equal(
      await graph.locator('[data-level]:not([data-level="none"])').count(),
      contributions.counts.length
    );
    const caption = page.locator('#career figcaption');
    assert.ok((await caption.textContent()).includes(contributions.readOn));
    assert.ok((await caption.textContent()).includes(total));

    const npmLink = page.locator(
      '#kairo a[href="https://www.npmjs.com/package/@kal-elsam/kairo-runtime"]'
    );
    await npmLink.waitFor({ state: 'visible' });
    assert.ok((await npmLink.textContent()).includes(npm.version));
    const npmNote = await npmLink.locator('..').textContent();
    assert.ok(npmNote.includes(npm.downloads.toLocaleString('en-US')));
    assert.ok(npmNote.includes(npm.start) && npmNote.includes(npm.end));
    assert.ok(npmNote.includes('automated installs'));

    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: output + '/' + viewport.name + '-hero.png',
      animations: 'disabled',
    });
    await graph.scrollIntoViewIfNeeded();
    const bounds = await graph.boundingBox();
    assert.ok(bounds && bounds.width > 0);
    assert.ok(
      bounds.x >= -2 && bounds.x + bounds.width <= viewport.width + 2,
      'Contribution grid exceeds viewport width'
    );
    await graph
      .locator('..')
      .locator('..')
      .screenshot({
        path: output + '/' + viewport.name + '-calendar.png',
        animations: 'disabled',
      });
    await npmLink.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: output + '/' + viewport.name + '-kairo.png',
      animations: 'disabled',
    });
    console.log(
      viewport.name + ': contribution and npm evidence checks passed'
    );
    await context.close();
  }
} finally {
  await browser.close();
}
