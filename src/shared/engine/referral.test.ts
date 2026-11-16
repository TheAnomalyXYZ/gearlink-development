import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_PAID_RECRUITS,
  NO_CLAIMS,
  REFERRAL_MILESTONES,
  decodeInvite,
  encodeInvite,
  mergeRewards,
  referralPayout,
} from './referral.js';

void test('pays nothing before anyone qualifies', () => {
  assert.equal(referralPayout(0, NO_CLAIMS), null);
});

void test('pays the recruit and the first milestone together', () => {
  const p = referralPayout(1, NO_CLAIMS);
  assert.ok(p);
  assert.equal(p.recruits, 1);
  assert.deepEqual(p.milestones, [1]);
  assert.deepEqual(p.next, { paidRecruits: 1, milestones: [1] });
});

void test('never pays the same recruit or milestone twice', () => {
  const first = referralPayout(3, NO_CLAIMS);
  assert.ok(first);
  assert.equal(referralPayout(3, first.next), null);
  const more = referralPayout(4, first.next);
  assert.ok(more);
  assert.equal(more.recruits, 1);
  assert.deepEqual(more.milestones, []);
});

void test('stops per-recruit pay at the cap but keeps milestones', () => {
  const all = REFERRAL_MILESTONES.map((m) => m.at);
  const capped = { paidRecruits: MAX_PAID_RECRUITS, milestones: all };
  assert.equal(referralPayout(MAX_PAID_RECRUITS + 10, capped), null);
  const p = referralPayout(MAX_PAID_RECRUITS + 10, NO_CLAIMS);
  assert.ok(p);
  assert.equal(p.recruits, MAX_PAID_RECRUITS);
  assert.deepEqual(p.milestones, all);
});

void test('mergeRewards adds up currency and keeps packs apart', () => {
  assert.deepEqual(
    mergeRewards([
      { kind: 'gems', amount: 50 },
      { kind: 'pack', packId: 'gold' },
      { kind: 'gems', amount: 50 },
      { kind: 'coins', amount: 10 },
    ]),
    [
      { kind: 'gems', amount: 100 },
      { kind: 'coins', amount: 10 },
      { kind: 'pack', packId: 'gold' },
    ]
  );
});

void test('invite link data round-trips a user id', () => {
  assert.equal(decodeInvite(encodeInvite('t2_abc123')), 't2_abc123');
});

void test('invite link data ignores anything that is not an invite', () => {
  assert.equal(decodeInvite(undefined), null);
  assert.equal(decodeInvite('not json'), null);
  assert.equal(decodeInvite('{"foo":1}'), null);
  assert.equal(decodeInvite('{"ref":"someone"}'), null);
  assert.equal(decodeInvite('{"ref":42}'), null);
});
