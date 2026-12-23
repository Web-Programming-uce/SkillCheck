// Signs a synthetic weekly event like Core's WebhookSignatureVerifier and posts it to the local n8n.
// Usage: node infra/n8n/send-signed-event.mjs [--tamper | --stale] [--id=<suffix>]
// The same --id sends the same event again, with a new signature; the default is a new event.
import { createHmac, randomUUID } from 'node:crypto';

const key = process.env.SKILLCHECK_N8N_WEBHOOK_SECRET;
if (!key) {
  console.error('Set SKILLCHECK_N8N_WEBHOOK_SECRET');
  process.exit(2);
}

const id = process.argv.find((value) => value.startsWith('--id='))?.slice(5) ?? randomUUID();
let body = JSON.stringify({
  eventId: `weekly-practice-summary:${id}`,
  type: 'weekly.practice-summary',
  users: [
    { userId: 'synthetic-user-1', consent: true, attempts: 3, averageScore: 78 },
    { userId: 'synthetic-user-2', consent: false, attempts: 1, averageScore: 64 },
  ],
});
const age = process.argv.includes('--stale') ? 301 : 0;
const t = Math.floor(Date.now() / 1000) - age;
const v1 = createHmac('sha256', key).update(`${t}.${body}`).digest('hex');
// Changes the body after signing: the user without consent becomes opted in.
if (process.argv.includes('--tamper')) body = body.replace('"consent":false', '"consent":true');

const response = await fetch('http://127.0.0.1:5678/webhook/weekly-practice-summary', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-SkillCheck-Signature': `t=${t},v1=${v1}` },
  body,
});
console.log(response.status, await response.text());
