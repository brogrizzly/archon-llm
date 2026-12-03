"""Build a self-contained Scriptable import from the pinned public CC0 checkpoint."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path)
parser.add_argument("--load-test", action="store_true")
args = parser.parse_args()

HERE = Path(__file__).resolve().parent
PILOT = HERE.parents[1] / "archon/checkpoints/pilot-smoke-test"
checkpoint = PILOT / "inference.pt"
if hashlib.sha256(checkpoint.read_bytes()).hexdigest() != "34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593":
    raise ValueError("Unexpected pilot checkpoint")
with ZipFile(checkpoint) as archive:
    weights = [base64.b64encode(archive.read(f"inference.pt/data/{i}")).decode() for i in range(20)]
merges = json.loads((PILOT / "tokenizer.json").read_text())["merges"]
engine = (HERE / "pilot.js").read_text() + """
function run(prompt) {
  try {
    const tensors = weights.map(encoded => new Float32Array(
      Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0)).buffer));
    return {text: generate(prompt, tensors, merges)};
  } catch (error) { return {error: error.message}; }
}
"""
engine += "\nconst weights=" + json.dumps(weights) + ";\nconst merges=" + json.dumps(merges) + ";"
script = """
const ask = new Alert();
ask.title = "Archon offline pilot";
ask.message = "One local run, up to eight tokens. This tiny text model often produces fragments. Try the reference prompt first.";
ask.addTextField("Short prompt", "Answer:");
ask.addAction("Run on this iPhone");
ask.addCancelAction("Cancel");
if (await ask.presentAlert() !== -1) {
  const view = new WebView();
  await view.loadHTML("<html lang='en'></html>");
  const prompt = ask.textFieldValue(0);
  const engine = ENGINE_SOURCE;
  const result = await view.evaluateJavaScript(engine + "\\nrun(" + JSON.stringify(prompt) + ")");
  const display = new Alert();
  display.title = result.error ? "Run stopped" : "Archon output";
  display.message = result.error || JSON.stringify(result.text);
  display.addAction("Done");
  await display.presentAlert();
}
Script.complete();
""".replace("ENGINE_SOURCE", json.dumps(engine))
package = {"name": "Archon Offline Pilot", "icon": {"color": "deep-blue", "glyph": "seedling"},
           "always_run_in_app": True, "share_sheet_inputs": [], "script": script}
if args.load_test:
    package["name"] = "Archon Inference Load Test"
    package["script"] = (HERE / "load-test.js").read_text().replace(
        "ENGINE_SOURCE", json.dumps(engine)
    )
args.output.write_text(json.dumps(package))
