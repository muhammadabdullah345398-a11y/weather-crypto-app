# Railway deployment

AtmosX runs as one Node.js web service plus one Railway MySQL service. Current Railway configuration is in .railway/railway.ts. It declares the two resources, references MYSQL_URL privately, runs reviewed migrations in pre-deploy, and checks /api/health. No worker or Redis is required.

## Before first deployment

1. Create or select a Railway project named AtmosX and review the resources described by .railway/railway.ts before applying them.
2. Provision Railway MySQL in the same project and environment. Keep it private; do not add a public TCP proxy for the application.
3. Connect the web service to the GitHub repository and production branch from the dashboard. Repository creation/push is a separate manual action.
4. Confirm the web service receives the database private MYSQL_URL reference. IaC creates a sealed auth secret. After generating a public domain, set BETTER_AUTH_URL=https://your-domain in the web service and redeploy.
5. Optionally add COINGECKO_API_KEY if you have a CoinGecko key. Open-Meteo needs no key.
6. Review the first Drizzle migration before deployment. Pre-deploy runs npm run db:migrate; a failure blocks activation so the app cannot start before migration success.
7. IaC sets restart policy to on failure with five retries. Verify PORT is not hardcoded, then generate the public domain.
8. Check /api/health, create an account, add a city and watchlist coin, then verify user isolation with a second account.

## Variables

| Variable | Local | Railway | Purpose |
|---|---|---|---|
| NODE_ENV | development | production | Runtime mode |
| PORT | 3000 (optional) | Railway provided | HTTP listener; Next.js uses Railway value |
| MYSQL_URL | Optional local URL | Reference to MySQL service | Preferred pooled connection |
| MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, MYSQLDATABASE | Local MySQL settings | Railway MySQL variables | Fallback connection settings |
| BETTER_AUTH_SECRET | User-generated | Railway sealed generated value | Auth and session security |
| BETTER_AUTH_URL | http://localhost:3000 | Public HTTPS domain | Auth base URL and trusted origin |
| COINGECKO_API_KEY | Optional | Optional | CoinGecko access tier key |

All secrets stay server-side. Never use NEXT_PUBLIC_ for secrets or database variables.

## Migrations and recovery

Generate schema changes with npm run db:generate, inspect SQL under drizzle/, and test against MySQL before merge. Deployments only run the reviewed Drizzle migration journal; do not use drizzle-kit push, drop/reset commands, or destructive production sync. If a migration fails, Railway blocks the new deployment and the prior app deployment remains active. For a faulty applied migration, restore from a verified backup or apply a reviewed forward migration; do not assume a down migration is safe.

Before production use, configure and verify Railway MySQL backups/PITR. Record retention and recovery objectives, test a restore into a separate service/environment, and keep a backup before risky schema changes. Availability depends on workspace and service configuration and can add cost. MySQL storage, app compute, network egress, backups, and CoinGecko plan usage may also add cost.

## Observability and rollback

Railway logs include structured provider, database, and private-write failures without returning stack traces or credentials. Use deployment logs and metrics to diagnose provider 429s and MySQL errors. The lightweight cache and rate limiter are per web process; if the app is later scaled to multiple replicas, requests may be cached and limited independently per replica. Health returns only ok or unavailable. Roll back application code through deployment history only when old code remains compatible with the migrated schema. Prefer additive migrations and forward fixes. For data loss, restore a backup in a separate environment and verify it before switching service references.

## Manual dashboard checklist

- [ ] Choose Railway project, environment, region, and GitHub repository/branch.
- [ ] Provision MySQL and confirm persistent storage and private networking.
- [ ] Review billing, backup/PITR availability, and retention settings.
- [ ] Set public HTTPS domain and BETTER_AUTH_URL.
- [ ] Add an optional CoinGecko key if the desired tier needs it.
- [ ] Review service variables, pre-deploy migration, restart policy, and health check.
- [ ] Run production smoke tests and verify backup recovery steps.

No production deployment, GitHub push, or dashboard modification is performed by this repository setup.
