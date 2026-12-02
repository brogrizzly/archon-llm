"""Score the short held-out prompts with the public CPU pilot."""

from collections import Counter
import json
from pathlib import Path

from archon.inference import InferenceFailure, run_request

DIRECTORY = Path(__file__).resolve().parent
PILOT = DIRECTORY.parents[1] / "archon/checkpoints/pilot-smoke-test"
GENERATION_CAP = 8


def main():
    totals = Counter()
    for line in (DIRECTORY / "prompts.jsonl").read_text().splitlines():
        case = json.loads(line)
        record = {"id": case["id"], "expected": case["expected"]}
        request = {"prompt": case["prompt"], "max_new_tokens": GENERATION_CAP}
        try:
            result = run_request(PILOT, request)["result"]
        except InferenceFailure as error:
            record["error"] = error.code
            status = "context_limited" if error.code == "PROMPT_TOO_LONG" else "runtime_error"
        else:
            record.update(result)
            if result["finish_reason"] == "context_limit":
                status = "context_limited"
            elif result["text"].strip() == case["expected"]:
                status = "correct"
            else:
                status = "incorrect"
        totals[status] += 1
        print(json.dumps({**record, "status": status}))
    print(json.dumps({"totals": totals, "max_new_tokens": GENERATION_CAP}))


if __name__ == "__main__":
    main()
