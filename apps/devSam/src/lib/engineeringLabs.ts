export type Candidate = {
  id: string;
  provider: string;
  eligible: boolean;
  quality: number;
  quota: number | null;
  cost: number;
};

export type RoutingDecision =
  | { status: 'assigned'; builder: string; reviewer: string; cost: number }
  | { status: 'blocked'; reason: string };

function validCandidate(candidate: Candidate): boolean {
  const { quota, quality, cost } = candidate;
  return (
    candidate.eligible &&
    Number.isInteger(quality) &&
    quality >= 0 &&
    quality <= 100 &&
    quota !== null &&
    Number.isSafeInteger(quota) &&
    quota >= 0 &&
    Number.isSafeInteger(cost) &&
    cost > 0 &&
    quota >= cost
  );
}

/** Synthetic policy: independent providers, minimum quality and known quota. */
export function routePair(candidates: readonly Candidate[]): RoutingDecision {
  const available = candidates.filter(validCandidate);
  const pairs = available.flatMap((builder) =>
    available
      .filter(
        (reviewer) =>
          builder.id !== reviewer.id &&
          builder.provider !== reviewer.provider &&
          builder.quality >= 75 &&
          reviewer.quality >= 85
      )
      .map((reviewer) => ({
        builder: builder.id,
        reviewer: reviewer.id,
        cost: builder.cost + reviewer.cost,
      }))
  );
  pairs.sort(
    (a, b) =>
      a.cost - b.cost ||
      a.builder.localeCompare(b.builder) ||
      a.reviewer.localeCompare(b.reviewer)
  );
  const first = pairs[0];
  return first
    ? { status: 'assigned', ...first }
    : {
        status: 'blocked',
        reason:
          'No independent eligible pair meets quality and known capacity.',
      };
}

export type BookingPhase =
  | 'inquiry'
  | 'qualified'
  | 'awaiting-confirmation'
  | 'booked'
  | 'handoff';
export type BookingEvent = {
  id: string;
  type: 'qualify' | 'offer' | 'confirm' | 'handoff';
  available?: boolean;
};
export type BookingState = {
  phase: BookingPhase;
  writes: number;
  seen: string[];
  message: string;
};

export function initialBooking(): BookingState {
  return {
    phase: 'inquiry',
    writes: 0,
    seen: [],
    message: 'Waiting for a customer inquiry.',
  };
}

export function transitionBooking(
  state: BookingState,
  event: BookingEvent
): BookingState {
  if (state.seen.includes(event.id))
    return { ...state, message: 'Duplicate event ignored.' };
  const next = { ...state, seen: [...state.seen, event.id] };
  if (event.type === 'handoff')
    return {
      ...next,
      phase: 'handoff',
      message: 'Operator handoff requested; automatic writes blocked.',
    };
  if (state.phase === 'handoff' || state.phase === 'booked')
    return { ...next, message: 'No further automated booking writes.' };
  if (event.type === 'qualify' && state.phase === 'inquiry') {
    return { ...next, phase: 'qualified', message: 'Intent qualified.' };
  }
  if (event.type === 'offer' && state.phase === 'qualified') {
    return event.available === true
      ? {
          ...next,
          phase: 'awaiting-confirmation',
          message: 'Slot offered; awaiting explicit confirmation.',
        }
      : { ...next, message: 'Slot unavailable; no write performed.' };
  }
  if (event.type === 'confirm' && state.phase === 'awaiting-confirmation') {
    return event.available === true
      ? {
          ...next,
          phase: 'booked',
          writes: state.writes + 1,
          message: 'Confirmed; one simulated write.',
        }
      : {
          ...next,
          phase: 'qualified',
          message: 'Slot no longer available; no write performed.',
        };
  }
  return { ...next, message: 'Transition rejected; no write performed.' };
}

export type LedgerEntry = {
  id: string;
  kind: 'income' | 'expense';
  minor: number;
};

function checkedMinor(value: number): number {
  if (!Number.isSafeInteger(value))
    throw new Error('Invalid or overflowing minor units.');
  return value;
}

export function reconcileLedger(
  opening: number,
  entries: readonly LedgerEntry[]
) {
  checkedMinor(opening);
  const seen = new Set<string>();
  let income = 0;
  let expenses = 0;
  entries.forEach((entry) => {
    if (
      !entry.id ||
      seen.has(entry.id) ||
      entry.minor <= 0 ||
      !Number.isSafeInteger(entry.minor) ||
      !['income', 'expense'].includes(entry.kind)
    ) {
      throw new Error('Invalid or duplicate ledger entry.');
    }
    seen.add(entry.id);
    if (entry.kind === 'income') income = checkedMinor(income + entry.minor);
    else expenses = checkedMinor(expenses + entry.minor);
  });
  const net = checkedMinor(income - expenses);
  return {
    opening,
    income,
    expenses,
    net,
    closing: checkedMinor(opening + net),
  };
}
