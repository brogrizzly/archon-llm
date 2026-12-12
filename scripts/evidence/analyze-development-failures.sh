#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Summarize failures from a validation-only development evaluation JSON.

Usage:
  bash scripts/evidence/analyze-development-failures.sh
      --input archon/runs/<run-dir>/development-evaluation.json

The analyzer rejects reports that identify any split other than validation or
that do not explicitly say heldout_test_used=false. It does not read the
existing held-out results file.
EOF
}

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
PYTHON="${PYTHON:-$ROOT/.pythonlibs/bin/python}"
INPUT=""

while (($#)); do
  case "$1" in
    --input)
      (($# >= 2)) || { echo "Missing value for --input." >&2; exit 2; }
      INPUT="$2"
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

[[ -n "$INPUT" ]] || { echo "--input is required." >&2; usage >&2; exit 2; }
[[ -x "$PYTHON" ]] || { echo "Python executable not found: $PYTHON" >&2; exit 1; }
cd "$ROOT"
exec "$PYTHON" -m evals.evidence.investigation \
  analyze-development-failures \
  --input "$INPUT"
