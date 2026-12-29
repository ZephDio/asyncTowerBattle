#!/usr/bin/env bash
# Deploys a commit of this repository to the production server over ssh: ships `git archive <commit>` into a release
# directory on the server, then runs `docker compose up -d --build` there. See docs/deploy.md.
set -euo pipefail

usage() {
	cat <<'USAGE'
Usage: pnpm deploy:prod [--yes] [--dry-run] [--skip-checks] [--any-branch] [--ref <commit> | --rollback]

  (none)         deploy origin/master (you must be on a clean master equal to origin/master)
  --ref <commit> deploy that commit (it must be in origin/master's history)
  --rollback     redeploy the previously deployed commit
  --any-branch   deploy the current commit of any branch, and allow --ref outside master's history (for testing)
  --skip-checks  do not run `pnpm typecheck` and `pnpm test` first (they only run for a normal deploy)
  --yes          do not ask for confirmation
  --dry-run      print every ssh command and do nothing

Configuration (environment, or the untracked .deploy.env at the repository root):
  DEPLOY_SSH   ssh target, host alias or user@host (default zeph@elieslou.com)
  DEPLOY_DIR   directory on the server, relative to its home or absolute (default /srv/asynctowerbattle)
  DEPLOY_URL   where the game is served (default https://tower.elieslou.com)
USAGE
}

yes=0 dry=0 skip=0 any=0 rollback=0 ref=""
while [ $# -gt 0 ]; do
	case "$1" in
	--yes) yes=1 ;;
	--dry-run) dry=1 ;;
	--skip-checks) skip=1 ;;
	--any-branch) any=1 ;;
	--rollback) rollback=1 ;;
	--ref)
		[ $# -ge 2 ] || {
			echo "--ref needs a commit" >&2
			exit 2
		}
		ref="$2"
		shift
		;;
	-h | --help)
		usage
		exit 0
		;;
	*)
		echo "unknown option: $1" >&2
		usage >&2
		exit 2
		;;
	esac
	shift
done

die() {
	echo "error: $*" >&2
	exit 1
}

[ "$rollback" -eq 0 ] || [ -z "$ref" ] || die "--rollback and --ref are exclusive"

cd "$(git rev-parse --show-toplevel)"
if [ -f .deploy.env ]; then
	for v in DEPLOY_SSH DEPLOY_DIR DEPLOY_URL; do
		if [ -n "${!v+x}" ]; then eval "saved_$v=\"\${$v}\""; fi
	done
	set -a
	# shellcheck disable=SC1091
	. ./.deploy.env
	set +a
	for v in DEPLOY_SSH DEPLOY_DIR DEPLOY_URL; do
		s="saved_$v"
		if [ -n "${!s+x}" ]; then eval "$v=\"\${$s}\""; fi
	done
fi

ssh_target="${DEPLOY_SSH:-zeph@elieslou.com}"
deploy_dir="${DEPLOY_DIR:-/srv/asynctowerbattle}"
deploy_url="${DEPLOY_URL:-https://tower.elieslou.com}"
deploy_url="${deploy_url%/}"
project="async-tower-battle"

exec 9>"${TMPDIR:-/tmp}/asynctowerbattle-deploy-$(id -u).lock"
flock -n 9 || die "another deploy is running"

ssh_opts=(-o BatchMode=yes -o ConnectTimeout=15)

# Runs a bash script (stdin of this function's caller is not used) on the server with quoted arguments.
remote() {
	local limit="$1" script="$2"
	shift 2
	local args=""
	for a in "$@"; do args+=" $(printf '%q' "$a")"; done
	if [ "$dry" -eq 1 ]; then
		echo "[dry-run] ssh $ssh_target (timeout ${limit}s) bash -s --$args <<'REMOTE'"
		echo "$script" | sed 's/^/[dry-run]   /'
		echo "[dry-run] REMOTE"
		return 0
	fi
	printf '%s\n' "$script" | timeout "$limit" ssh "${ssh_opts[@]}" "$ssh_target" "bash -s --$args"
}

echo "Fetching origin..."
git fetch --quiet origin master

# --- which commit ---
current=""
previous=""
if [ "$dry" -eq 0 ]; then
	state="$(remote 30 'cd "$1" 2>/dev/null || exit 0; [ -L current ] && basename "$(readlink current)"; echo; [ -f previous ] && cat previous; true' "$deploy_dir")" || die "cannot read the server state"
	current="$(printf '%s\n' "$state" | sed -n 1p)"
	previous="$(printf '%s\n' "$state" | sed -n 2p)"
fi

if [ "$rollback" -eq 1 ]; then
	[ "$dry" -eq 1 ] && previous="<previous commit>" || [ -n "$previous" ] || die "no previous deploy recorded on the server"
	target="$previous"
elif [ -n "$ref" ]; then
	target="$(git rev-parse --verify --quiet "$ref^{commit}")" || die "unknown commit: $ref"
elif [ "$any" -eq 1 ]; then
	target="$(git rev-parse HEAD)"
else
	branch="$(git rev-parse --abbrev-ref HEAD)"
	[ "$branch" = master ] || die "on branch '$branch', deploys run from master (--any-branch to override)"
	target="$(git rev-parse HEAD)"
	[ "$target" = "$(git rev-parse origin/master)" ] || die "local master differs from origin/master: pull or push first"
fi

if [ "$rollback" -eq 0 ] && [ "$any" -eq 0 ] && [ -n "$ref" ]; then
	git merge-base --is-ancestor "$target" origin/master || die "$ref is not in origin/master's history (--any-branch to override)"
fi

checks=0
if [ "$rollback" -eq 0 ] && [ -z "$ref" ] && [ "$skip" -eq 0 ]; then
	checks=1
fi
if [ "$rollback" -eq 0 ] && [ -z "$ref" ]; then
	[ -z "$(git status --porcelain)" ] || die "uncommitted changes, commit or stash them first"
	if [ "$any" -eq 1 ]; then
		echo "warning: --any-branch: deploying $(git rev-parse --abbrev-ref HEAD), not necessarily on origin"
	fi
fi

if [ "$dry" -eq 0 ] && [[ ! "$target" =~ ^[0-9a-f]{40}$ ]]; then
	die "bad commit hash: $target"
fi
if [ "$dry" -eq 0 ]; then
	git cat-file -e "$target^{commit}" 2>/dev/null || die "commit $target is not in this clone (git fetch it first)"
fi

echo "Deploying: $(git log -1 --format='%h %s' "$target" 2>/dev/null || echo "$target")"
echo "Server:    $ssh_target:$deploy_dir (currently ${current:-unknown}, previous ${previous:-none})"
echo "Target:    $deploy_url"

if [ "$rollback" -eq 1 ] || { [ -n "$current" ] && [ "$current" != "$target" ]; }; then
	if [ -n "$current" ] && git cat-file -e "$current^{commit}" 2>/dev/null && git cat-file -e "$target^{commit}" 2>/dev/null; then
		new="$(git ls-tree --name-only "$current:server/prisma/migrations" 2>/dev/null | sort || true)"
		tgt="$(git ls-tree --name-only "$target:server/prisma/migrations" 2>/dev/null | sort || true)"
		extra="$(comm -23 <(printf '%s\n' "$new") <(printf '%s\n' "$tgt") | grep -v migration_lock || true)"
		if [ -n "$extra" ]; then
			echo "WARNING: the database already has migrations the target does not know (they are NOT reversed):"
			printf '  %s\n' $extra
		fi
	fi
fi

if [ "$checks" -eq 1 ]; then
	if [ "$dry" -eq 1 ]; then
		echo "[dry-run] would run: pnpm typecheck && pnpm test"
	else
		echo "Running pnpm typecheck..."
		pnpm typecheck
		echo "Running pnpm test..."
		pnpm test
	fi
else
	echo "Checks:    skipped"
fi

if [ "$dry" -eq 0 ] && [ "$yes" -eq 0 ]; then
	printf 'Deploy %s? [y/N] ' "${target:0:7}"
	read -r answer
	[ "$answer" = y ] || [ "$answer" = Y ] || die "cancelled"
fi

# --- ship the commit ---
prepare='set -euo pipefail; umask 002; cd; [ -d "$1" ] || { echo "$1 does not exist on the server, see docs/deploy.md" >&2; exit 1; }; mkdir -p "$1/releases"; cd "$1"; [ -f .env ] || { echo "missing $1/.env on the server, see docs/deploy.md" >&2; exit 1; }; rm -rf "releases/$2.tmp"; mkdir "releases/$2.tmp"'
remote 30 "$prepare" "$deploy_dir" "$target"
if [ "$dry" -eq 1 ]; then
	echo "[dry-run] git archive $target | ssh $ssh_target 'umask 002 && cd && tar -x -C $deploy_dir/releases/$target.tmp'"
else
	git archive "$target" | timeout 300 ssh "${ssh_opts[@]}" "$ssh_target" "umask 002 && cd && tar -x -C $(printf '%q' "$deploy_dir")/releases/$target.tmp"
fi

# --- build and start (the database service is only touched if its definition changed) ---
up='set -euo pipefail; umask 002; cd; cd "$1"
exec 8>.lock; flock -n 8 || { echo "another deploy is running on the server" >&2; exit 1; }
if [ ! -d "releases/$2" ]; then mv "releases/$2.tmp" "releases/$2"; else rm -rf "releases/$2.tmp"; fi
old=""; [ -L current ] && old="$(basename "$(readlink current)")"
ok=1
timeout 1200 docker compose --env-file "$PWD/.env" -p "$3" -f "$PWD/releases/$2/docker-compose.yml" --project-directory "$PWD/releases/$2" up -d --build --remove-orphans </dev/null || ok=0
if [ "$ok" -eq 1 ]; then
	if [ -n "$old" ] && [ "$old" != "$2" ]; then echo "$old" > previous; fi
	ln -sfn "releases/$2" current
	ls -1dt releases/*/ | tail -n +6 | while read -r d; do case "$d" in */"$2"/|*/"$old"/) ;; *) rm -rf "$d" ;; esac; done
	docker image prune -f --filter until=168h >/dev/null </dev/null || true
fi
[ "$ok" -eq 1 ]'
remote 1300 "$up" "$deploy_dir" "$target" "$project" || {
	echo "compose failed on the server; logs:" >&2
	remote 60 'cd; cd "$1"; docker compose -p "$2" ps -a </dev/null; docker compose -p "$2" logs --tail 60 </dev/null' "$deploy_dir" "$project" >&2 || true
	die "deploy failed: some services may already run the new build while the server still records the old commit as current; check with docker compose -p $project ps"
}

# --- check ---
if [ "$dry" -eq 1 ]; then
	echo "[dry-run] would poll $deploy_url/api/health for 180s and request $deploy_url/"
	exit 0
fi
echo "Waiting for $deploy_url/api/health..."
ok=0
body=""
for _ in $(seq 1 36); do
	rc=0
	body="$(curl -fsS -m 10 "$deploy_url/api/health" 2>/dev/null)" || rc=$?
	if [ "$rc" -eq 0 ] && [[ "$body" == *'"status":"ok"'* ]]; then
		ok=1
		break
	fi
	# 35 TLS handshake, 51/60/83 certificate: retrying will not fix those, the proxy or certificate is wrong.
	case "$rc" in
	35 | 51 | 58 | 59 | 60 | 66 | 77 | 80 | 83 | 90 | 91)
		die "TLS problem on $deploy_url (curl exit $rc): check the certificate and the reverse proxy on the server (docs/deploy.md); the containers themselves may be fine, and curl is never run with -k"
		;;
	esac
	sleep 5
done
if [ "$ok" -eq 0 ] || ! curl -fsS -m 10 -o /dev/null "$deploy_url/"; then
	echo "health check failed; container logs:" >&2
	remote 60 'cd; cd "$1"; docker compose -p "$2" ps -a </dev/null; docker compose -p "$2" logs --tail 60 </dev/null' "$deploy_dir" "$project" >&2 || true
	die "the deploy is up but not healthy (roll back with: pnpm deploy:prod --rollback)"
fi
echo "Deployed ${target:0:7}: health $body"
echo "Roll back with: pnpm deploy:prod --rollback"
