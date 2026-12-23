# Weekly practice summary in n8n (WP-147, local only)

Set `SKILLCHECK_N8N_WEBHOOK_SECRET` to a random value in the shell; never write it to a file. `-p` keeps n8n outside `skillcheck-dev`. Run from the repository root, with `DC` standing for `docker compose -p skillcheck-automation -f infra/compose.automation.yaml`:

1. Start: `DC up -d`, then wait for `http://127.0.0.1:5678/healthz/readiness`.
2. Import: `DC cp infra/n8n/workflows/weekly-practice-summary.json n8n:/tmp/workflow.json`, then `DC exec n8n n8n import:workflow --input=/tmp/workflow.json`.
3. Activate: `DC exec n8n n8n publish:workflow --id=skillcheckWeekly1`, then `DC restart n8n`.
4. Run: `node infra/n8n/send-signed-event.mjs`, adding `--tamper` or `--stale` for a 401. Two runs with the same `--id=demo` show the duplicate answer. Status lines: `DC logs n8n`.
5. Stop and delete its data: `DC down -v`.

## Event contract (WP-245)

Core sends `POST /webhook/weekly-practice-summary` with `X-SkillCheck-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "t.body">`:

```json
{
  "eventId": "weekly-practice-summary:2026-W51",
  "type": "weekly.practice-summary",
  "from": "2026-12-14T05:00:00Z",
  "to": "2026-12-21T05:00:00Z",
  "users": [{ "userId": "<Keycloak subject>", "consent": true, "attempts": 3, "averageScore": 78 }]
}
```

Only learners with `weeklyReportOptIn` are read. The event has no email, name, transcript or audio reference. `averageScore` is `null` without a scored attempt.

| Answer | Meaning |
| --- | --- |
| 200, `duplicate: false` | Accepted. `deliveredCount` is a recorded status: no message is sent yet |
| 200, `duplicate: true` | The event ID was already accepted, so nothing is delivered again. Core treats it as success |
| 400 | Valid signature, but the event ID, the type or the user list is not valid |
| 401 | Missing, wrong or expired signature (300 s) |

The workflow keeps accepted event IDs in its static data for 60 days, also across restarts. n8n saves this data only for the published workflow, not for test runs in the editor. `N8N_CONCURRENCY_PRODUCTION_LIMIT` must stay at 1: it prevents two simultaneous copies from passing the check.

## Run Core and n8n together

Core sends the last complete week (Monday to Monday, Ecuador time) on Monday at 08:00 and retries every hour until 20:00. Both replicas run the job, and PostgreSQL lets only one send. Without a URL and a secret the producer is off, which is the default.

With `POSTGRES_PASSWORD` and `SKILLCHECK_N8N_WEBHOOK_SECRET` set in the shell, use this command as `DC` in the steps above:

```sh
docker compose -p skillcheck-weekly -f infra/compose.yaml -f infra/compose.automation.yaml -f infra/compose.weekly-summary.yaml
```

`WEEKLY_SUMMARY_CRON='*/20 * * * * *'` runs the job every 20 seconds for a demonstration. Core only sends when at least one learner has opted in.

Test the workflow code without Docker: `node --test infra/n8n/weekly-practice-summary.test.mjs`.
