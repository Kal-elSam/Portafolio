import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parsePublicCalendar,
  parsePublicNpm,
  loadPublicProfile,
} from '../src/lib/publicProfile.ts';

const DAY = 86_400_000;
const makeCalendar = () => ({
  schema_version: 1,
  source: 'https://github.com/users/Kal-elSam/contributions',
  read_on: '2026-01-01',
  days: Array.from({ length: 366 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1) - (365 - i) * DAY)
      .toISOString()
      .slice(0, 10),
    level: 1,
    count: 2,
  })),
});
const makeNpm = () => ({
  schema_version: 1,
  npm: {
    package: '@kal-elsam/kairo-runtime',
    latest: '1.2.3',
    downloads: 10,
    start: '2025-12-01',
    end: '2025-12-31',
  },
});
const fallback = {
  contributions: parsePublicCalendar(makeCalendar()),
  npm: parsePublicNpm(makeNpm()),
};

test('calendar maps exact counts, dates and levels', () => {
  assert.equal(fallback.contributions.total, 732);
  assert.equal(fallback.contributions.counts.length, 366);
  assert.equal(fallback.contributions.levels.length, 366);
});
test('rejects missing counts, invalid levels, duplicate and impossible dates', () => {
  for (const mutation of [
    (r) => {
      r.days[0].count = null;
    },
    (r) => {
      r.days[0].level = 5;
    },
    (r) => {
      r.days[1].date = r.days[0].date;
    },
    (r) => {
      r.days[0].date = '2025-02-30';
    },
    (r) => {
      r.source = 'https://example.com';
    },
    (r) => {
      r.schema_version = 2;
    },
  ]) {
    const raw = makeCalendar();
    mutation(raw);
    assert.throws(() => parsePublicCalendar(raw));
  }
});
test('rejects malformed npm count and version', () => {
  const raw = makeNpm();
  raw.npm.downloads = -1;
  assert.throws(() => parsePublicNpm(raw));
  raw.npm.downloads = 10;
  raw.npm.latest = '<script>';
  assert.throws(() => parsePublicNpm(raw));
});
test('uses independently valid newer upstream data', async () => {
  const calendar = makeCalendar();
  calendar.days[0].count = 7;
  const result = await loadPublicProfile(
    fallback,
    async (url) =>
      new Response(
        JSON.stringify(
          String(url).endsWith('contributions.json') ? calendar : makeNpm()
        )
      )
  );
  assert.equal(result.contributions.total, 737);
  assert.equal(result.npm.version, '1.2.3');
});
test('keeps dated fallback on upstream errors or older data', async () => {
  const failed = await loadPublicProfile(fallback, async () => {
    throw new Error('offline');
  });
  assert.deepEqual(failed, fallback);
  const partial = await loadPublicProfile(fallback, async (url) => {
    if (String(url).endsWith('contributions.json')) return new Response('{}');
    const npm = makeNpm();
    npm.npm.downloads = 20;
    return new Response(JSON.stringify(npm));
  });
  assert.deepEqual(partial.contributions, fallback.contributions);
  assert.equal(partial.npm.downloads, 20);
  const old = makeNpm();
  old.npm.end = '2025-12-30';
  const result = await loadPublicProfile(
    fallback,
    async (url) =>
      new Response(
        JSON.stringify(
          String(url).endsWith('contributions.json') ? makeCalendar() : old
        )
      )
  );
  assert.deepEqual(result.npm, fallback.npm);
});
