# Deploying to production

`pnpm deploy:prod` deploys a commit of this repository to the server (game on `https://tower.elieslou.com`) from your machine, over ssh. It ships `git archive <commit>` into `/srv/asynctowerbattle/releases/<hash>` on the server and runs `docker compose -p async-tower-battle up -d --build` there, then checks `/api/health` and `/`. Nothing is built or pulled from GitHub on the server's behalf: the server needs no GitHub access.

## First-time setup

- Every deployer's ssh user is in the `docker` group (root-equivalent on that host).
- The deploy directory is shared: `/srv/asynctowerbattle`, group `users`, mode 2775 (setgid, so new files keep the group), created once as root:

  ```sh
  sudo mkdir -p /srv/asynctowerbattle
  sudo chgrp users /srv/asynctowerbattle && sudo chmod 2775 /srv/asynctowerbattle
  ```

  The command runs with `umask 002`, so releases and state files stay group-writable.
- `/srv/asynctowerbattle/.env` (never in the repository, mode 640, group `users`): `JWT_SECRET`, `POSTGRES_PASSWORD` (must match the existing database), `GOOGLE_CLIENT_ID`, `APP_PORT=8080`.
- Done on 2026-12-28: the deploy directory started as `~/asynctowerbattle` and was redone from scratch in `/srv/asynctowerbattle` (the `.env` copied with `install -m 640`, then a normal deploy), so every file there is created group-writable. If you ever move an existing tree, run `chgrp -R users` and `chmod -R g+rwX` on it first.
- The compose project name is `async-tower-battle`, so the existing `async-tower-battle_postgres-data` volume (the players' data) is reused. The database service is only recreated if its definition changes.
- Optional local `.deploy.env` (untracked): `DEPLOY_SSH` (default `zeph@elieslou.com`; use your own ssh user), `DEPLOY_DIR` (default `/srv/asynctowerbattle`, relative paths are under the ssh user's home), `DEPLOY_URL` (default `https://tower.elieslou.com`).

## HTTPS

The game lives on its own subdomain, `tower.elieslou.com` (the ssh target stays `elieslou.com`: same machine). The subdomain needs a DNS record before Caddy can get its certificate: an `A`/`AAAA` record for `tower` pointing where `elieslou.com` points (a wildcard record also works). Check with `getent hosts tower.elieslou.com`.

TLS ends on the host, not in the containers. On helium a Caddy container (host network, project `share`, Caddyfile `/home/aetherall/share/Caddyfile` on the server, not in this repository; it also serves `share.elieslou.com`, so add the block, do not replace the file) gets and renews the Let's Encrypt certificate and proxies to the published port of the `client` service. Caddyfile block:

```
tower.elieslou.com {
	header Strict-Transport-Security "max-age=300"
	reverse_proxy 127.0.0.1:8080
}
```

Caddy redirects port 80 to HTTPS by itself, sets `Host` and `X-Forwarded-Proto https`, and `client/nginx.conf` forwards that header to the server. Raise the HSTS `max-age` (for example 86400, then 31536000) once everything works; no `includeSubDomains` or preload without a decision.

- Add the Caddy block before a deploy that uses the `https://` default `DEPLOY_URL`: the health check stops with a TLS message otherwise, though the containers may already be up.
- `client/nginx.conf` trusts the incoming `X-Forwarded-Proto`, so while 8080 is public a direct client can spoof it. The server does not read it today; bind the port to `127.0.0.1` (below) before anything starts to.
- Google sign-in: add `https://tower.elieslou.com` to the OAuth client's authorized JavaScript origins in Google's console, and remove `http://elieslou.com:8080` (and `https://elieslou.com`, if it was added) once the switch is done. The server has no cookies and its CORS is open, so nothing else depends on the origin.
- Once HTTPS works, `docker-compose.yml` publishes the game on `127.0.0.1:${APP_PORT:-8080}` only, and port 8080 can leave the firewall list (`networking.firewall.allowedTCPPorts` in the dotfiles). Rollback: put the bind back to `${APP_PORT:-8080}:80`, re-add 8080 to the firewall and set `DEPLOY_URL=http://elieslou.com:8080` in `.deploy.env`.
- Checks: `curl -I https://tower.elieslou.com` (200, `strict-transport-security`), `curl -I http://tower.elieslou.com` (redirect to https), `curl https://tower.elieslou.com/api/health`, and the certificate dates: `echo | openssl s_client -connect tower.elieslou.com:443 -servername tower.elieslou.com 2>/dev/null | openssl x509 -noout -dates`.
- Rollback of the proxy: remove the site block and reload Caddy; the game is then on `http://elieslou.com:8080` again as long as the port is still published publicly.

## Deploy

```sh
pnpm deploy:prod             # master: checks, confirmation, deploy
pnpm deploy:prod --dry-run   # prints the ssh commands of the deploy, runs nothing (it does not read the server's state, so a rollback target is a placeholder)
pnpm deploy:prod --yes --skip-checks
pnpm deploy:prod --any-branch  # deploy the current commit of any branch (testing)
```

A normal deploy refuses to run unless you are on a clean `master` equal to `origin/master` (after a fetch). It runs `pnpm typecheck` and `pnpm test`, asks to confirm, ships the commit, rebuilds and recreates the changed services, and polls the health route for up to 180 s. On failure it prints the compose logs. A local lock and a server-side lock prevent two deploys at once. Releases are kept in `releases/` (the last five), `current` points at the running one and `previous` holds the commit before it. Volumes are never removed.

## Rollback

```sh
pnpm deploy:prod --rollback      # redeploy the previous commit
pnpm deploy:prod --ref <commit>  # redeploy any commit of master's history
```

Migrations are not reversed. The server runs `prisma migrate deploy` at start, so older code runs against the already migrated database. The command lists the migrations the database has and the target commit lacks; check the older code is compatible with them. Database backups are manual: `docker exec async-tower-battle-postgres-1 pg_dump -U atb -d atb > ~/backups/atb-$(date +%F).sql` on the server.
