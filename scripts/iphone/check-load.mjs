// Exercise the packaged UI and real weights with a simulated Scriptable host.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const pkg = JSON.parse(fs.readFileSync(process.argv[2]));
async function trial(stopAfter, clock = Date) {
  let report, dismiss, samples = 0;
  class Alert {
    addAction() {} addCancelAction() {}
    presentAlert() { return 0; }
  }
  class WebView {
    constructor() {
      this.context = vm.createContext({TextEncoder, TextDecoder, performance, atob,
        document:{hidden:false,body:{},addEventListener(){},getElementById(){return {};}}});
      this.context.window=this.context;
    }
    loadHTML() {}
    present() { return new Promise(resolve => {dismiss=resolve;}); }
    evaluateJavaScript(code) {
      if (code.startsWith("sample(") && samples++ === stopAfter) this.context.stopped=true;
      const value=vm.runInContext(code,this.context);
      if (code.startsWith("document.body.innerHTML")) dismiss();
      return value;
    }
  }
  await vm.runInNewContext("(async()=>{"+pkg.script+"})()",{Alert,WebView,Date:clock,
    Device:{batteryLevel:()=>-1,systemVersion:()=>"test-os",screenBrightness:()=>0.42,isCharging:()=>false,isFullyCharged:()=>false},
    Script:{complete(){}},Pasteboard:{copyString(text){report = JSON.parse(text);}}});
  return report;
}
const stopped = await trial(10);
assert.equal(stopped.requests,10,JSON.stringify(stopped));
assert.equal(stopped.inputTokens,560);
assert.equal(stopped.outputTokens,80);
assert.equal(stopped.stop,"stopped or backgrounded");
assert.equal(stopped.batteryDropPercentagePoints,null);
assert.equal(stopped.device.osVersion,"test-os");
assert.equal(stopped.device.model,null);
assert.equal(stopped.brightnessStartPercent,42);
assert.ok(stopped.elapsedMs >= stopped.inferenceMs && stopped.inferenceMs > 0);
assert.equal(stopped.requestsPerSecond,1000*stopped.requests/stopped.elapsedMs);
const timed = await trial(Infinity);
assert.equal(timed.stop,"time limit",JSON.stringify(timed));
assert.ok(timed.elapsedMs >= 30000 && timed.requests > 0);
assert.equal(timed.inputTokens,56 * timed.requests);
assert.equal(timed.outputTokens,8 * timed.requests);
console.log(JSON.stringify(timed));
