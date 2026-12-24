// Runs the Code node of the exported workflow with the n8n globals it uses.
// node --test infra/n8n/weekly-practice-summary.test.mjs
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeEach, test } from 'node:test';

const workflow = JSON.parse(readFileSync(new URL('workflows/weekly-practice-summary.json', import.meta.url), 'utf8'));
const { jsCode } = workflow.nodes.find((node) => node.name === 'Verify and filter consent').parameters;
const AsyncFunction = (async () => {}).constructor;
const execute = new AsyncFunction('$env', '$input', '$getWorkflowStaticData', 'require', 'console', jsCode);

const key = 'synthetic-key';
const event = {
  eventId: 'weekly-practice-summary:2026-W51',
  type: 'weekly.practice-summary',
  users: [
    { userId: 'synthetic-user-1', consent: true, attempts: 3, averageScore: 78 },
    { userId: 'synthetic-user-2', consent: false, attempts: 1, averageScore: 64 },
  ],
};
let stored;
let logs;
beforeEach(() => {
  stored = {};
  logs = [];
});

async function deliver(payload, { age = 0, tamper = (text) => text } = {}) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const t = Math.floor(Date.now() / 1000) - age;
  const v1 = createHmac('sha256', key).update(`${t}.${body}`).digest('hex');
  const [{ json }] = await execute.call(
    { helpers: { getBinaryDataBuffer: async () => Buffer.from(tamper(body)) } },
    { SKILLCHECK_N8N_WEBHOOK_SECRET: key },
    { first: () => ({ json: { headers: { 'x-skillcheck-signature': `t=${t},v1=${v1}` } } }) },
    () => stored,
    createRequire(import.meta.url),
    { log: (line) => logs.push(line) },
  );
  return json;
}

const accepted = { received: true, duplicate: false, deliveredCount: 1, skippedNoConsent: 1 };
const duplicate = { received: true, duplicate: true, deliveredCount: 0, skippedNoConsent: 0 };

test('a new event counts only learners with consent', async () => {
  assert.deepEqual(await deliver(event), { statusCode: 200, body: accepted });
});

test('a replay is not delivered again, also with a new signature', async () => {
  await deliver(event);
  assert.deepEqual((await deliver(event)).body, duplicate);
  assert.deepEqual((await deliver(event, { age: 200 })).body, duplicate);
});

test('another week is a new event', async () => {
  await deliver(event);
  assert.deepEqual((await deliver({ ...event, eventId: 'weekly-practice-summary:2026-W52' })).body, accepted);
});

test('a rejected event does not use up its identifier', async () => {
  assert.equal((await deliver(event, { tamper: (text) => text.replace('false', 'true') })).statusCode, 401);
  assert.equal((await deliver(event, { age: 301 })).statusCode, 401);
  assert.deepEqual(stored, {});
  assert.deepEqual((await deliver(event)).body, accepted);
});

test('a signed event without a valid identifier, type or user list is rejected', async () => {
  const invalid = [
    { ...event, eventId: undefined }, { ...event, eventId: '__proto__' }, { ...event, type: 'other' },
    { ...event, users: undefined }, 'null', 'not json',
  ];
  for (const payload of invalid) assert.equal((await deliver(payload)).statusCode, 400);
  assert.deepEqual(stored, {});
});

test('old identifiers expire and recent ones stay', async () => {
  const day = 86_400_000;
  stored.seenEvents = { old: Date.now() - 61 * day, recent: Date.now() - 59 * day };
  await deliver(event);
  assert.deepEqual(Object.keys(stored.seenEvents), ['recent', event.eventId]);
});

test('the log has status and counts only', async () => {
  await deliver(event);
  await deliver(event);
  assert.equal(logs.length, 2);
  assert.ok(!logs.join().includes('synthetic-user'));
});
