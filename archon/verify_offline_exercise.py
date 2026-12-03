"""Verify only the public downloadable exercise, without private model access."""

from __future__ import annotations

import argparse
import hashlib
import http.server
import io
import json
from pathlib import Path, PurePosixPath
import tempfile
import threading
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent.parent
MAX_ZIP_BYTES = 5 * 1024 * 1024
MAX_EXPANDED_BYTES = 8 * 1024 * 1024


def verify(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=20) as response:
        data = response.read(MAX_ZIP_BYTES + 1)
    if len(data) > MAX_ZIP_BYTES:
        raise ValueError("Exercise ZIP exceeds its five-MiB download cap.")
    manifest = json.loads(
        (ROOT / "artifacts/archon-site/public/models/archon-bpe-manifest.json")
        .read_text(encoding="utf-8")
    )
    expected_models = {
        f"models/{record['file']}": record
        for record in manifest["files"].values()
    }
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        if len(entries) > 64 or sum(entry.file_size for entry in entries) > MAX_EXPANDED_BYTES:
            raise ValueError("Exercise ZIP exceeds its bounded expansion limits.")
        names = [entry.filename for entry in entries]
        if len(set(names)) != len(names):
            raise ValueError("Duplicate archive names are not allowed.")
        for name in names:
            path = PurePosixPath(name)
            if path.is_absolute() or ".." in path.parts or "\\" in name:
                raise ValueError("Unsafe archive path.")
            if path.suffix.lower() in {".pt", ".pth", ".pickle", ".pkl"}:
                raise ValueError("Pickle-based model material is not allowed.")
            if path.suffix == ".safetensors" and name not in expected_models:
                raise ValueError("Unapproved weights in public exercise.")
        if archive.testzip() is not None:
            raise ValueError("ZIP CRC integrity failed.")
        precache = json.loads(archive.read("precache-manifest.json"))
        if any(name.endswith((".safetensors", ".zip")) for name in precache["files"]):
            raise ValueError("Manual model downloads must not be precached.")
        if not {"index.html", "START-HERE.txt", "service-worker.js"} <= set(names):
            raise ValueError("Exercise installation files are incomplete.")
        for name, pin in expected_models.items():
            tensor = archive.read(name)
            if len(tensor) != pin["bytes"] or hashlib.sha256(tensor).hexdigest() != pin["sha256"]:
                raise ValueError(f"Public model pin mismatch: {name}")

        with tempfile.TemporaryDirectory(prefix="archon-public-exercise-") as temp:
            # All names and total expansion size were checked before extracting.
            archive.extractall(temp)

            class QuietHandler(http.server.SimpleHTTPRequestHandler):
                def __init__(self, *args, **kwargs):
                    super().__init__(*args, directory=temp, **kwargs)

                def log_message(self, *_args):
                    pass

            server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                for name in names:
                    local_url = f"http://127.0.0.1:{server.server_port}/{name}"
                    with urllib.request.urlopen(local_url, timeout=10) as response:
                        if response.read(MAX_EXPANDED_BYTES + 1) != archive.read(name):
                            raise ValueError(f"Extracted HTTP response differs: {name}")
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=5)
    return {
        "status": "passed",
        "zip_bytes": len(data),
        "zip_sha256": hashlib.sha256(data).hexdigest(),
        "archive_entries": len(names),
        "zip_crc": "passed",
        "model_file_pin_checks": len(expected_models),
        "extracted_http_assets_checked": len(names),
        "weights_precached": False,
        "scope": "Actual preview ZIP download, extraction, public weight pins and static HTTP responses. Not a browser execution or physical-phone install test.",
        "physical_iphone_installation": "not tested",
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--url",
        default="http://localhost:80/downloads/archon-offline-exercise.zip",
    )
    parser.add_argument("--json-out", type=Path)
    args = parser.parse_args()
    result = verify(args.url)
    encoded = json.dumps(result, indent=2) + "\n"
    if args.json_out:
        args.json_out.write_text(encoded, encoding="utf-8")
    print(encoded, end="")


if __name__ == "__main__":
    main()
