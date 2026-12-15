import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const output = process.env.SCREENSHOT_DIR || 'lab-screenshots';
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
    });
    await context.route('**/*', (route) =>
      new URL(route.request().url()).origin === 'http://127.0.0.1:3100'
        ? route.continue()
        : route.abort()
    );
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:3100/work/engineering-labs', {
      waitUntil: 'networkidle',
    });
    const routing = page.getByTestId('routing-result');
    assert.match(await routing.textContent(), /Assigned/);
    await page.getByLabel('Quota scenario').selectOption('limited');
    assert.match(await routing.textContent(), /Model A/);
    await page.getByLabel('Quota scenario').selectOption('unknown');
    assert.match(await routing.textContent(), /Blocked/);
    const booking = page.getByTestId('booking-result');
    await page
      .getByRole('button', { name: 'Confirm booking', exact: true })
      .click();
    assert.match(await booking.textContent(), /writes: 0/);
    await page.getByRole('button', { name: 'Qualify inquiry' }).click();
    await page.getByRole('button', { name: 'Offer slot' }).click();
    await page
      .getByRole('button', { name: 'Confirm booking', exact: true })
      .click();
    assert.match(await booking.textContent(), /writes: 1/);
    await page.getByRole('button', { name: 'Replay last event' }).click();
    assert.match(await booking.textContent(), /Duplicate event ignored/);
    assert.match(await booking.textContent(), /writes: 1/);
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await page.getByRole('button', { name: 'Human handoff' }).click();
    await page
      .getByRole('button', { name: 'Confirm booking', exact: true })
      .click();
    assert.match(await booking.textContent(), /writes: 0/);
    const ledger = page.getByTestId('ledger-result');
    assert.match(await ledger.textContent(), /3,124\.50/);
    await page.getByLabel('Include synthetic extra expense ($250.50)').check();
    assert.match(await ledger.textContent(), /2,874\.00/);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2
      )
    );
    await page.screenshot({
      path: output + '/' + viewport.name + '.png',
      fullPage: true,
      animations: 'disabled',
    });
    console.log(
      viewport.name + ': routing, booking and ledger interactions passed'
    );
    await context.close();
  }
} finally {
  await browser.close();
}
