# Deploying to production

`pnpm deploy:prod` deploys `master` to the server (game on `http://elieslou.com:8080`) from your machine. The server runs the root `docker-compose.yml` as a Portainer stack deployed from the Git repository. The command triggers that stack's webhook, so Portainer pulls `master` and rebuilds; it then checks the game answers.

## First-time setup

1. In Portainer, open the stack, enable the **Webhook** under "Automatic updates" (it must track the `master` branch) and copy its URL.
2. Put it in the untracked `.deploy.env` at the repository root (never commit it, it is in `.gitignore`):

   ```sh
   PORTAINER_WEBHOOK_URL=https://…/api/stacks/webhooks/…
   # optional
   # DEPLOY_URL=http://elieslou.com:8080
   # DEPLOY_SSH=zeph@elieslou.com   # call the webhook from the server, if Portainer is not reachable from your machine
   ```

The stack's own environment (`JWT_SECRET`, `POSTGRES_PASSWORD`, `GOOGLE_CLIENT_ID`, `APP_PORT`) lives in Portainer, not in the repository.

## Deploy

```sh
pnpm deploy:prod            # checks, asks for confirmation, deploys
pnpm deploy:prod --dry-run  # prints what it would do, triggers nothing
pnpm deploy:prod --yes --skip-checks
pnpm deploy:prod --any-branch  # allow a branch other than master
```

With `--any-branch` the command checks that branch locally, but Portainer still deploys the branch its stack tracks: to test a branch for real, push it and point the stack's reference at it in Portainer (then set it back to `master`).

```sh
```

It refuses to run unless you are on `master`, the tree is clean and `master` equals `origin/master` (after a fetch), so nothing unpushed is shipped. It then runs `pnpm typecheck` and `pnpm test` (unless `--skip-checks`), asks to confirm, calls the webhook, polls `/api/health` for up to 180 s and requests `/`. The deployed commit is written to `.deploy-last`. Two deploys cannot run at once (lock file). The database is never stopped and volumes are never removed.

## Rollback

A webhook cannot pin a commit: it always deploys the tip of the tracked branch. To roll back, `git revert` the bad commit on `master`, push it (through the PR workflow) and deploy. For an emergency, in Portainer change the stack's reference to a known good commit and use "Pull and redeploy", then restore the reference.

Migrations are not reversed by a rollback: the server runs `prisma migrate deploy` at start, so an older code version runs against the already migrated database. Check that the older code is compatible with the migrations applied since (look at `server/prisma/migrations`).
