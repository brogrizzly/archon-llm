#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Verify frozen split digests and pinned original/follow-up evidence artifacts.

Usage:
  bash scripts/evidence/verify-evidence-hashes.sh
      [--manifest evals/evidence/seed-extension-44-55-66-artifacts.json]

The held-out test is hashed for integrity only. This command does not score,
display, or analyze held-out examples. Model checkpoints stay in ignored
archon/runs/ and are not added to Git.
EOF
}

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
PYTHON="${PYTHON:-$ROOT/.pythonlibs/bin/python}"
MANIFEST="evals/evidence/seed-extension-44-55-66-artifacts.json"

while (($#)); do
  case "$1" in
    --manifest)
      (($# >= 2)) || { echo "Missing value for --manifest." >&2; exit 2; }
      MANIFEST="$2"
      shift 2
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

[[ -x "$PYTHON" ]] || { echo "Python executable not found: $PYTHON" >&2; exit 1; }
cd "$ROOT"
exec "$PYTHON" -m evals.evidence.investigation verify-hashes \
  --manifest "$MANIFEST"
