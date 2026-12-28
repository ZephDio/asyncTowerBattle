#!/usr/bin/env bash
# Deploys origin/master to the production server by triggering the Portainer stack webhook, then checks the game answers.
# The stack is deployed from the Git repository in Portainer: the webhook makes Portainer pull master and redeploy.
# See docs/deploy.md.
set -euo pipefail

usage() {
	cat <<'USAGE'
Usage: pnpm deploy:prod [--yes] [--dry-run] [--skip-checks] [--any-branch]

  --yes          do not ask for confirmation
  --dry-run      print what would be done, trigger nothing
  --skip-checks  do not run `pnpm typecheck` and `pnpm test` first
  --any-branch   allow any branch, not only master (for testing: Portainer still deploys the branch its stack tracks)

Configuration (environment, or the untracked .deploy.env at the repository root):
  PORTAINER_WEBHOOK_URL  the stack's webhook URL (secret, required)
  DEPLOY_URL             where the game is served (default http://elieslou.com:8080)
  DEPLOY_SSH             optional ssh target (host alias or user@host): the webhook is then called from that
                         machine, for a Portainer that is not reachable from here
USAGE
}

yes=0
dry=0
skip=0
any=0
for arg in "$@"; do
	case "$arg" in
	--yes) yes=1 ;;
	--dry-run) dry=1 ;;
	--skip-checks) skip=1 ;;
	--any-branch) any=1 ;;
	-h | --help)
		usage
		exit 0
		;;
	*)
		echo "unknown option: $arg" >&2
		usage >&2
		exit 2
		;;
	esac
done

root="$(git rev-parse --show-toplevel)"
cd "$root"

if [ -f .deploy.env ]; then
	set -a
	# shellcheck disable=SC1091
	. ./.deploy.env
	set +a
fi

deploy_url="${DEPLOY_URL:-http://elieslou.com:8080}"
deploy_url="${deploy_url%/}"
ssh_target="${DEPLOY_SSH:-}"

die() {
	echo "error: $*" >&2
	exit 1
}

if [ -z "${PORTAINER_WEBHOOK_URL:-}" ] && [ "$dry" -eq 0 ]; then
	die "PORTAINER_WEBHOOK_URL is not set (environment or .deploy.env), see docs/deploy.md"
fi

exec 9>"${TMPDIR:-/tmp}/asynctowerbattle-deploy.lock"
flock -n 9 || die "another deploy is running"

echo "Fetching origin..."
git fetch --quiet origin master

branch="$(git rev-parse --abbrev-ref HEAD)"
if [ "$any" -eq 0 ]; then
	[ "$branch" = master ] || die "on branch '$branch', deploys run from master (--any-branch to override)"
fi
[ -z "$(git status --porcelain)" ] || die "uncommitted changes, commit or stash them first"
head="$(git rev-parse HEAD)"
remote="$(git rev-parse origin/master)"
if [ "$any" -eq 0 ]; then
	[ "$head" = "$remote" ] || die "local master ($head) differs from origin/master ($remote): pull or push first"
else
	echo "warning: --any-branch on '$branch'. Portainer deploys the branch its stack tracks, not this checkout."
	git rev-parse --verify --quiet "origin/$branch" >/dev/null || echo "warning: '$branch' is not pushed to origin"
fi

echo "Deploying: $(git log -1 --format='%h %s' HEAD)"
echo "Target:    $deploy_url"
if [ -n "$ssh_target" ]; then
	echo "Webhook:   called through ssh $ssh_target"
else
	echo "Webhook:   called from this machine"
fi

run_checks() {
	echo "Running pnpm typecheck..."
	pnpm typecheck
	echo "Running pnpm test..."
	pnpm test
}

if [ "$skip" -eq 1 ]; then
	echo "Checks:    skipped"
elif [ "$dry" -eq 1 ]; then
	echo "[dry-run] would run: pnpm typecheck && pnpm test"
else
	run_checks
fi

if [ "$dry" -eq 0 ] && [ "$yes" -eq 0 ]; then
	printf 'Trigger the deploy of %s? [y/N] ' "${head:0:7}"
	read -r answer
	[ "$answer" = y ] || [ "$answer" = Y ] || die "cancelled"
fi

# The webhook URL is secret: it goes to curl through stdin, never through an argument.
trigger() {
	local config
	config="url = \"${PORTAINER_WEBHOOK_URL}\"
request = \"POST\"
silent
show-error
output = \"/dev/null\"
write-out = \"%{http_code}\"
max-time = 600"
	if [ -n "$ssh_target" ]; then
		printf '%s\n' "$config" | timeout 660 ssh -o BatchMode=yes -o ConnectTimeout=15 "$ssh_target" 'curl -K -'
	else
		printf '%s\n' "$config" | timeout 660 curl -K -
	fi
}

health() {
	curl -fsS -m 10 "$deploy_url/api/health" 2>/dev/null || true
}

if [ "$dry" -eq 1 ]; then
	if [ -n "$ssh_target" ]; then
		echo "[dry-run] would run: ssh $ssh_target 'curl -K -'  (POST to the Portainer webhook, URL sent on stdin)"
	else
		echo "[dry-run] would run: curl -X POST <PORTAINER_WEBHOOK_URL>  (URL sent on stdin)"
	fi
	echo "[dry-run] would then poll $deploy_url/api/health for 180s and request $deploy_url/"
	echo "[dry-run] current health: $(health)"
	exit 0
fi

echo "Triggering the Portainer webhook (Portainer pulls master and rebuilds, this can take minutes)..."
code="$(trigger)" || die "the webhook call failed"
case "$code" in
2??) echo "Webhook answered $code." ;;
*) die "the webhook answered HTTP $code" ;;
esac

echo "Waiting for $deploy_url/api/health..."
ok=0
for _ in $(seq 1 36); do
	if body="$(curl -fsS -m 10 "$deploy_url/api/health" 2>/dev/null)" && [[ "$body" == *'"status":"ok"'* ]]; then
		ok=1
		break
	fi
	sleep 5
done
[ "$ok" -eq 1 ] || die "health check failed after 180s; see the stack's container logs in Portainer"
curl -fsS -m 10 -o /dev/null "$deploy_url/" || die "$deploy_url/ does not answer; see the stack's container logs in Portainer"

echo "Deployed ${head:0:7}: health $body"
echo "Deployed commit recorded in .deploy-last (previous: $(cat .deploy-last 2>/dev/null || echo none))"
echo "$head" >.deploy-last
