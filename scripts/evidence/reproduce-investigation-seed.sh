#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Reproduce one investigative direct UTF-8 seed without evaluating held-out data.

Usage:
  bash scripts/evidence/reproduce-investigation-seed.sh [--seed 55|66|44]
      [--output-dir archon/runs/<new-run-dir>] [--check-only]

Defaults to seed 55, the investigative baseline only. Seed 66 is the
validation-loss comparison; seed 44 is the missing-value control. Output is
workspace-only under ignored archon/runs/. Existing seed artifacts are never
overwritten. --check-only verifies prerequisites and development split hashes
without training.
EOF
}

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
PYTHON="${PYTHON:-$ROOT/.pythonlibs/bin/python}"
SEED=55
OUTPUT_DIR=""
CHECK_ONLY=0

while (($#)); do
  case "$1" in
    --seed)
      (($# >= 2)) || { echo "Missing value for --seed." >&2; exit 2; }
      SEED="$2"
      shift 2
      ;;
    --output-dir)
      (($# >= 2)) || { echo "Missing value for --output-dir." >&2; exit 2; }
      OUTPUT_DIR="$2"
      shift 2
      ;;
    --check-only)
      CHECK_ONLY=1
      shift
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

case "$SEED" in
  44|55|66) ;;
  *) echo "Allowed investigation seeds are 44, 55, and 66." >&2; exit 2 ;;
esac

if ((CHECK_ONLY)); then
  [[ -z "$OUTPUT_DIR" ]] || { echo "--output-dir cannot be used with --check-only." >&2; exit 2; }
  [[ -x "$PYTHON" ]] || { echo "Python executable not found: $PYTHON" >&2; exit 1; }
  cd "$ROOT"
  exec "$PYTHON" -m evals.evidence.investigation check --seed "$SEED"
fi

if [[ -z "$OUTPUT_DIR" ]]; then
  STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  OUTPUT_DIR="archon/runs/direct-utf8-seed${SEED}-${STAMP}-$$"
fi
[[ -x "$PYTHON" ]] || { echo "Python executable not found: $PYTHON" >&2; exit 1; }
cd "$ROOT"
exec "$PYTHON" -m evals.evidence.investigation reproduce \
  --seed "$SEED" \
  --run-dir "$OUTPUT_DIR"
