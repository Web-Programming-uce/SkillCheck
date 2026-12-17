# Weekly practice summary in n8n (WP-147, local only)

Set `SKILLCHECK_N8N_WEBHOOK_SECRET` to a random value in the shell; never write it to a file. `-p` keeps n8n outside `skillcheck-dev`. Run from the repository root, with `DC` standing for `docker compose -p skillcheck-automation -f infra/compose.automation.yaml`:

1. Start: `DC up -d`, then wait for `http://127.0.0.1:5678/healthz/readiness`.
2. Import: `DC cp infra/n8n/workflows/weekly-practice-summary.json n8n:/tmp/workflow.json`, then `DC exec n8n n8n import:workflow --input=/tmp/workflow.json`.
3. Activate: `DC exec n8n n8n publish:workflow --id=skillcheckWeekly1`, then `DC restart n8n`.
4. Run: `node infra/n8n/send-signed-event.mjs`, adding `--tamper` or `--stale` for a 401. Status lines: `DC logs n8n`.
5. Stop and delete its data: `DC down -v`.
