# Week 4 evidence · WP-218

Create one `docs/sprint-4/evidence/SK-xxx.md` file on the story branch. The first line must start with `Status: ` and state what was observed and what remains pending. Write in English. Link the Jira key, base SHA and exact tested revision or CI run. Never include credentials, private media, transcripts or raw tokens.

```md
Status: Local verification pending.
# SK-xxx · Story title
## Changes
Affected requirement IDs, files, environment and inputs.
## Commands and results
Exact commands, exit status, observed output and links to sanitized artifacts.
## Acceptance
- [ ] One check per acceptance criterion.
## Limitations
Missing environments, deviations, owner and next check.
```

From the integrated checkout run `git grep -n '^Status: ' -- 'docs/sprint-4/evidence/SK-*.md'`. Confirm that each match is on line 1. Compare each statement with the linked source, test scope and revision. Update [Master §13.5](../../requirements/SkillCheck_Master_Specification.md#135-week-4-requirement-ledger) only for supported claims. If the evidence covers a subset, keep the row partial. Publish the matching README and Confluence change note together. Missing evidence stays pending even when CI passes.
