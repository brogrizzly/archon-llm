#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Evaluate selected investigation checkpoints on the validation/development split only.

Usage:
  bash scripts/evidence/evaluate-development.sh
      [--run-dir archon/runs/evidence-v1-seeds-44-55-66]
      [--seeds 55,66,44]
      [--output archon/runs/<run-dir>/development-evaluation.json]

Default roles: seed 55 baseline, seed 66 loss comparison, seed 44
missing-value control. Validation has been used for checkpoint selection, so
these are exploratory development results, not an independent final test.
The script never reads or scores the held-out test split.
EOF
}

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
PYTHON="${PYTHON:-$ROOT/.pythonlibs/bin/python}"
RUN_DIR="archon/runs/evidence-v1-seeds-44-55-66"
SEEDS="55,66,44"
OUTPUT=""

while (($#)); do
  case "$1" in
    --run-dir)
      (($# >= 2)) || { echo "Missing value for --run-dir." >&2; exit 2; }
      RUN_DIR="$2"
      shift 2
      ;;
    --seeds)
      (($# >= 2)) || { echo "Missing value for --seeds." >&2; exit 2; }
      SEEDS="$2"
      shift 2
      ;;
    --output)
      (($# >= 2)) || { echo "Missing value for --output." >&2; exit 2; }
      OUTPUT="$2"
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
if [[ -z "$OUTPUT" ]]; then
  STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  OUTPUT="${RUN_DIR%/}/development-evaluation-${STAMP}-$$.json"
fi
cd "$ROOT"
exec "$PYTHON" -m evals.evidence.investigation evaluate-development \
  --run-dir "$RUN_DIR" \
  --seeds "$SEEDS" \
  --output "$OUTPUT"
