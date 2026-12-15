import Link from 'next/link';
import { useState } from 'react';

import CaseShell from '@/components/case/CaseShell';

import {
  initialBooking,
  reconcileLedger,
  routePair,
  transitionBooking,
} from '@/lib/engineeringLabs';

import type { BookingEvent, Candidate } from '@/lib/engineeringLabs';

import shared from '@/components/case/case.module.css';

import styles from './engineeringLabs.module.css';

const SECTIONS = [
  { id: 'top', label: 'Overview' },
  { id: 'routing', label: 'Kairo routing' },
  { id: 'booking', label: 'ARI booking' },
  { id: 'ledger', label: 'Financial ledger' },
];

const CANDIDATES: Candidate[] = [
  {
    id: 'Model A',
    provider: 'Provider A',
    eligible: true,
    quality: 92,
    quota: 12,
    cost: 4,
  },
  {
    id: 'Model B',
    provider: 'Provider B',
    eligible: true,
    quality: 88,
    quota: 8,
    cost: 3,
  },
  {
    id: 'Model C',
    provider: 'Provider C',
    eligible: true,
    quality: 78,
    quota: 10,
    cost: 2,
  },
];

function RoutingLab() {
  const [scenario, setScenario] = useState('normal');
  const candidates = CANDIDATES.map((c) => {
    if (scenario === 'limited' && c.id === 'Model B') return { ...c, quota: 0 };
    if (scenario === 'unknown' && c.quality >= 85) return { ...c, quota: null };
    return c;
  });
  const result = routePair(candidates);
  return (
    <div className={styles.lab}>
      <label htmlFor="routing-scenario" className={styles.field}>
        Quota scenario
        <select
          id="routing-scenario"
          value={scenario}
          onChange={(event) => setScenario(event.target.value)}
        >
          <option value="normal">Known capacity</option>
          <option value="limited">Provider B exhausted</option>
          <option value="unknown">Reviewer capacity unknown</option>
        </select>
      </label>
      <div className={styles.grid}>
        {candidates.map((c) => (
          <article className={styles.tile} key={c.id}>
            <h3>{c.id}</h3>
            <p>{c.provider}</p>
            <p>Quality: {c.quality}/100</p>
            <p>Capacity: {c.quota === null ? 'Unknown' : c.quota}</p>
            <p>Role cost: {c.cost} units</p>
          </article>
        ))}
      </div>
      <div className={styles.result} role="status" data-testid="routing-result">
        {result.status === 'assigned' ? (
          <>
            <strong>Assigned</strong>
            <p>
              Builder: {result.builder} · Reviewer: {result.reviewer}
            </p>
            <p>Combined synthetic cost: {result.cost} units</p>
          </>
        ) : (
          <>
            <strong>Blocked</strong>
            <p>{result.reason}</p>
          </>
        )}
      </div>
      <p className={styles.note}>
        Illustrative policy: builder quality ≥ 75, reviewer ≥ 85, independent
        providers, known quota. Not the actual Kairo routing engine.
      </p>
    </div>
  );
}

function BookingLab() {
  const [state, setState] = useState(initialBooking);
  const [available, setAvailable] = useState(true);
  const [last, setLast] = useState<BookingEvent | null>(null);
  function act(type: BookingEvent['type']) {
    const event = { id: String(state.seen.length + 1), type, available };
    setLast(event);
    setState((previous) => transitionBooking(previous, event));
  }
  return (
    <div className={styles.lab}>
      <label className={styles.check} htmlFor="booking-available">
        <input
          id="booking-available"
          type="checkbox"
          checked={available}
          onChange={(event) => setAvailable(event.target.checked)}
        />{' '}
        Synthetic slot available
      </label>
      <div className={styles.buttons}>
        <button type="button" onClick={() => act('qualify')}>
          Qualify inquiry
        </button>
        <button type="button" onClick={() => act('offer')}>
          Offer slot
        </button>
        <button type="button" onClick={() => act('confirm')}>
          Confirm booking
        </button>
        <button type="button" onClick={() => act('handoff')}>
          Human handoff
        </button>
        <button
          type="button"
          disabled={!last}
          onClick={() => {
            if (last) setState((previous) => transitionBooking(previous, last));
          }}
        >
          Replay last event
        </button>
        <button
          type="button"
          onClick={() => {
            setState(initialBooking());
            setAvailable(true);
            setLast(null);
          }}
        >
          Reset
        </button>
      </div>
      <div className={styles.result} role="status" data-testid="booking-result">
        <strong>State: {state.phase}</strong>
        <p>Simulated calendar writes: {state.writes}</p>
        <p>{state.message}</p>
      </div>
      <p className={styles.note}>
        Local state machine only. No LLM, WhatsApp, external calendar, real
        booking or personal data.
      </p>
    </div>
  );
}

const LEDGER = [
  { id: 'salary', kind: 'income' as const, minor: 450000 },
  { id: 'rent', kind: 'expense' as const, minor: 175000 },
  { id: 'supplies', kind: 'expense' as const, minor: 62550 },
];
const money = (minor: number) =>
  (minor / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

function LedgerLab() {
  const [extra, setExtra] = useState(false);
  const entries = extra
    ? [...LEDGER, { id: 'extra', kind: 'expense' as const, minor: 25050 }]
    : LEDGER;
  const totals = reconcileLedger(100000, entries);
  return (
    <div className={styles.lab}>
      <label className={styles.check} htmlFor="ledger-extra">
        <input
          id="ledger-extra"
          type="checkbox"
          checked={extra}
          onChange={(event) => setExtra(event.target.checked)}
        />{' '}
        Include synthetic extra expense ($250.50)
      </label>
      <dl className={styles.grid}>
        {(
          [
            ['Opening', totals.opening],
            ['Income', totals.income],
            ['Expenses', totals.expenses],
            ['Closing', totals.closing],
          ] as const
        ).map(([label, value]) => (
          <div className={styles.tile} key={label}>
            <dt>{label}</dt>
            <dd className={shared.mono}>{money(value)}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.result} role="status" data-testid="ledger-result">
        <strong>Closing balance: {money(totals.closing)}</strong>
        <p>
          {money(totals.opening)} + {money(totals.income)} −{' '}
          {money(totals.expenses)} = {money(totals.closing)}
        </p>
        <p>Arithmetic in integer minor units · {entries.length} entries</p>
      </div>
      <p className={styles.note}>
        Fictional USD ledger. Educational software demonstration, not investment
        guidance or actual financial records.
      </p>
    </div>
  );
}

export default function EngineeringLabs() {
  return (
    <CaseShell
      meta={{
        title: 'Engineering labs',
        description:
          'Interactive synthetic examples of model routing, booking state and financial arithmetic.',
        caption: 'Interactive demos',
      }}
      sections={SECTIONS}
      next={{
        href: '/work/kairo-runtime',
        kicker: 'Read the case',
        title: 'Kairo Runtime',
        line: 'Explore the open-source project and engineering decisions.',
      }}
    >
      <section id="top" className={shared.section} aria-labelledby="labs-title">
        <div className={shared.wrap}>
          <p className={shared.kicker}>Systems engineering · Interactive</p>
          <h1 id="labs-title" className={shared.h2}>
            Engineering labs
          </h1>
          <p className={shared.lede}>
            Change a condition, inspect the decision and see which invariant
            protects the system. These are independent, synthetic
            demonstrations, not live production systems.
          </p>
        </div>
      </section>
      <section
        id="routing"
        className={shared.section}
        aria-labelledby="routing-title"
      >
        <div className={shared.wrap}>
          <p className={shared.kicker}>01 · AI infrastructure</p>
          <h2 id="routing-title" className={shared.h2}>
            Kairo routing lab
          </h2>
          <p className={shared.lede}>
            Select a feasible builder and reviewer without treating unknown
            capacity as available.
          </p>
          <RoutingLab />
          <p className={shared.links}>
            <Link className={shared.ghost} href="/work/kairo-runtime">
              Read Kairo case study
            </Link>
          </p>
        </div>
      </section>
      <section
        id="booking"
        className={shared.section}
        aria-labelledby="booking-title"
      >
        <div className={shared.wrap}>
          <p className={shared.kicker}>02 · Applied AI</p>
          <h2 id="booking-title" className={shared.h2}>
            ARI booking lab
          </h2>
          <p className={shared.lede}>
            Explore explicit state transitions and guarded, idempotent booking
            writes.
          </p>
          <BookingLab />
          <p className={shared.links}>
            <Link className={shared.ghost} href="/work/how-i-built-ari">
              Read ARI case study
            </Link>
          </p>
        </div>
      </section>
      <section
        id="ledger"
        className={shared.section}
        aria-labelledby="ledger-title"
      >
        <div className={shared.wrap}>
          <p className={shared.kicker}>03 · Financial software</p>
          <h2 id="ledger-title" className={shared.h2}>
            Private Income Lab
          </h2>
          <p className={shared.lede}>
            Reconcile a small ledger using exact minor units and explicit domain
            validation.
          </p>
          <LedgerLab />
          <p className={shared.links}>
            <a
              className={shared.ghost}
              href="https://github.com/Kal-elSam/Kal-elSam/blob/main/showcases/pil.md"
            >
              Read the public technical case
            </a>
          </p>
        </div>
      </section>
    </CaseShell>
  );
}
