export type ContributionSnapshot = {
  source: string;
  sourceUrl: string;
  readOn: string;
  firstDay: string;
  total: number;
  counts: readonly number[];
  levels: string;
};

export type NpmSignal = {
  version: string;
  downloads: number;
  start: string;
  end: string;
};

export type PublicProfile = {
  contributions: ContributionSnapshot;
  npm: NpmSignal;
};

const DAY = 86_400_000;
const SOURCE = 'https://github.com/users/Kal-elSam/contributions';
const BASE = 'https://raw.githubusercontent.com/Kal-elSam/Kal-elSam/main/data/';

function record(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new Error('Expected an object');
  }
  return input as Record<string, unknown>;
}

function date(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Invalid ISO date');
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new Error('Invalid calendar date');
  }
  return value;
}

function nonnegative(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('Invalid nonnegative integer');
  }
  return value;
}

export function parsePublicCalendar(input: unknown): ContributionSnapshot {
  const raw = record(input);
  if (
    raw.schema_version !== 1 ||
    raw.source !== SOURCE ||
    !Array.isArray(raw.days)
  ) {
    throw new Error('Unsupported contribution contract');
  }
  if (raw.days.length < 350 || raw.days.length > 371) {
    throw new Error('Incomplete contribution calendar');
  }
  const readOn = date(raw.read_on);
  const days = raw.days.map((entry: unknown) => {
    const day = record(entry);
    const level = nonnegative(day.level);
    if (level > 4) throw new Error('Invalid contribution level');
    // The UI displays an exact total. Reject incomplete counts rather than
    // treating missing public data as zero.
    return { date: date(day.date), level, count: nonnegative(day.count) };
  });
  days.forEach((day, i) => {
    if (i > 0 && Date.parse(day.date) - Date.parse(days[i - 1].date) !== DAY) {
      throw new Error('Non-contiguous contribution calendar');
    }
  });
  const last = days[days.length - 1].date;
  const age = Date.parse(readOn) - Date.parse(last);
  if (age < 0 || age > 2 * DAY) throw new Error('Invalid snapshot boundary');
  if (Date.parse(readOn) > Date.now() + DAY) throw new Error('Future snapshot');
  const total = days.reduce((sum, day) => sum + day.count, 0);
  nonnegative(total);
  return {
    source: 'github.com/Kal-elSam',
    sourceUrl: 'https://github.com/Kal-elSam',
    readOn,
    firstDay: days[0].date,
    total,
    counts: days.map((day) => day.count),
    levels: days.map((day) => day.level).join(''),
  };
}

export function parsePublicNpm(input: unknown): NpmSignal {
  const raw = record(input);
  const npm = record(raw.npm);
  if (
    raw.schema_version !== 1 ||
    npm.package !== '@kal-elsam/kairo-runtime' ||
    typeof npm.latest !== 'string' ||
    !/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.+-]+)?$/.test(npm.latest)
  ) {
    throw new Error('Unsupported npm contract');
  }
  const start = date(npm.start);
  const end = date(npm.end);
  if (start > end || Date.parse(end) > Date.now() + DAY)
    throw new Error('Invalid reporting window');
  return {
    version: npm.latest,
    downloads: nonnegative(npm.downloads),
    start,
    end,
  };
}

async function getJson(
  file: 'contributions.json' | 'public-signals.json',
  request: typeof fetch
): Promise<unknown> {
  const response = await request(BASE + file, {
    signal: AbortSignal.timeout(4000),
    headers: { Accept: 'application/json' },
    redirect: 'error',
  });
  if (!response.ok) throw new Error('Public profile data unavailable');
  const body = await response.text();
  if (body.length > 150_000)
    throw new Error('Public profile response too large');
  return JSON.parse(body) as unknown;
}

/** Called by getStaticProps only. Each independently dated signal can fall back. */
export async function loadPublicProfile(
  fallback: PublicProfile,
  request: typeof fetch = fetch
): Promise<PublicProfile> {
  const [calendar, npm] = await Promise.allSettled([
    getJson('contributions.json', request).then(parsePublicCalendar),
    getJson('public-signals.json', request).then(parsePublicNpm),
  ]);
  return {
    contributions:
      calendar.status === 'fulfilled' &&
      calendar.value.readOn >= fallback.contributions.readOn
        ? calendar.value
        : fallback.contributions,
    npm:
      npm.status === 'fulfilled' && npm.value.end >= fallback.npm.end
        ? npm.value
        : fallback.npm,
  };
}
