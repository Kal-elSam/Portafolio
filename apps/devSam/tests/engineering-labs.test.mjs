import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  routePair,
  initialBooking,
  transitionBooking,
  reconcileLedger,
} from '../src/lib/engineeringLabs.ts';

const a = {
  id: 'A',
  provider: 'one',
  eligible: true,
  quality: 90,
  quota: 10,
  cost: 2,
};
const b = {
  id: 'B',
  provider: 'two',
  eligible: true,
  quality: 88,
  quota: 10,
  cost: 3,
};
test('routing chooses independent qualified pair at minimum cost', () => {
  assert.deepEqual(routePair([a, b, { ...b, id: 'C', cost: 5 }]), {
    status: 'assigned',
    builder: 'A',
    reviewer: 'B',
    cost: 5,
  });
});
test('routing blocks unknown capacity, same provider, quality failures and ineligible candidates', () => {
  for (const other of [
    { ...b, quota: null },
    { ...b, quota: 0 },
    { ...b, quota: -1 },
    { ...b, quality: 60 },
    { ...b, provider: 'one' },
    { ...b, eligible: false },
  ]) {
    assert.equal(routePair([a, other]).status, 'blocked');
  }
});
test('booking requires qualification, availability and explicit confirmation', () => {
  let state = initialBooking();
  state = transitionBooking(state, {
    id: '0',
    type: 'confirm',
    available: true,
  });
  assert.equal(state.writes, 0);
  state = transitionBooking(state, { id: '1', type: 'qualify' });
  state = transitionBooking(state, {
    id: '2',
    type: 'offer',
    available: false,
  });
  assert.equal(state.phase, 'qualified');
  state = transitionBooking(state, { id: '3', type: 'offer', available: true });
  assert.equal(state.phase, 'awaiting-confirmation');
  assert.equal(state.writes, 0);
  state = transitionBooking(state, {
    id: '4',
    type: 'confirm',
    available: false,
  });
  assert.equal(state.phase, 'qualified');
  assert.equal(state.writes, 0);
  state = transitionBooking(state, { id: '5', type: 'offer', available: true });
  state = transitionBooking(state, {
    id: '6',
    type: 'confirm',
    available: true,
  });
  assert.equal(state.phase, 'booked');
  assert.equal(state.writes, 1);
  assert.equal(
    transitionBooking(state, { id: '6', type: 'confirm', available: true })
      .writes,
    1
  );
  assert.equal(
    transitionBooking(state, { id: '7', type: 'confirm', available: true })
      .writes,
    1
  );
});
test('handoff prevents automated writes', () => {
  let state = initialBooking();
  state = transitionBooking(state, { id: '1', type: 'handoff' });
  state = transitionBooking(state, {
    id: '2',
    type: 'confirm',
    available: true,
  });
  assert.equal(state.phase, 'handoff');
  assert.equal(state.writes, 0);
});
test('ledger uses exact minor-unit arithmetic', () => {
  assert.deepEqual(
    reconcileLedger(10000, [
      { id: '1', kind: 'income', minor: 345 },
      { id: '2', kind: 'expense', minor: 123 },
    ]),
    { opening: 10000, income: 345, expenses: 123, net: 222, closing: 10222 }
  );
});
test('ledger rejects malformed, duplicate and overflowing entries', () => {
  for (const entries of [
    [{ id: '1', kind: 'income', minor: 0.1 }],
    [{ id: '1', kind: 'expense', minor: -5 }],
    [{ id: '1', kind: 'invalid', minor: 5 }],
    [
      { id: '1', kind: 'income', minor: 1 },
      { id: '1', kind: 'expense', minor: 1 },
    ],
  ]) {
    assert.throws(() => reconcileLedger(0, entries));
  }
  assert.throws(() =>
    reconcileLedger(Number.MAX_SAFE_INTEGER, [
      { id: '1', kind: 'income', minor: 1 },
    ])
  );
});
