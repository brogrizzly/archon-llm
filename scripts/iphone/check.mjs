// Run against the actual downloadable import, including the Scriptable wrapper.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const pkg = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const fixture = JSON.parse(fs.readFileSync(new URL(
  "../../archon/tests/golden/pilot-smoke-inference.json", import.meta.url
)));
async function simulate(prompt, cancel = false) {
  let result;
  let evaluations = 0;
  class Alert {
    addTextField() {}
    addAction() {}
    addCancelAction() {}
    textFieldValue() { return prompt; }
    presentAlert() { result = this.message; return cancel ? -1 : 0; }
  }
  class WebView {
    loadHTML() {}
    evaluateJavaScript(source) {
      evaluations++;
      return vm.runInNewContext(source, {TextEncoder, TextDecoder, atob});
    }
  }
  await vm.runInNewContext('(async () => {' + pkg.script + '})()', {
    Alert, WebView, Script: {complete() {}}
  });
  return {result, evaluations};
}
assert.equal((await simulate(fixture.prompt)).result, JSON.stringify(fixture.expected.text));
assert.equal((await simulate("  ")).result, "Enter a short prompt.");
assert.match((await simulate("x".repeat(256))).result, /Shorten/);
assert.match((await simulate("x".repeat(257))).result, /256 bytes/);
assert.equal((await simulate(fixture.prompt, true)).evaluations, 0);
console.log("Reference output, empty prompt, context limit, byte limit and cancel passed.");
