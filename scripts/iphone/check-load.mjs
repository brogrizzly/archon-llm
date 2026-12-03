// Exercise the packaged UI and real weights with a simulated Scriptable host.
import fs from "node:fs";
import vm from "node:vm";
import {Worker} from "node:worker_threads";
import assert from "node:assert/strict";
const pkg = JSON.parse(fs.readFileSync(process.argv[2]));
async function trial(stopAfter, count = 1, repeatChoice = 0, plugged = false) {
  let report, dismiss, samples = 0;
  const workers = [];
  let ticks = 0;
  const saved = [];
  const files = {documentsDirectory:()=>"/local",joinPath:(a,b)=>a+"/"+b,fileExists:()=>true,
    writeString:(_path,data)=>saved.push(JSON.parse(data))};
  class Alert {
    addAction() {} addCancelAction() {} addTextField() {}
    textFieldValue() { return "music playing"; }
    presentAlert() { return this.title === "Concurrent Archon instances" ? count-1 : this.title === "Archon inference load test" ? repeatChoice : 0; }
  }
  class WebView {
    constructor() {
      this.primary = workers.length === 0;
      if (count > 1) {
        this.worker = new Worker(`
          const {parentPort} = require("node:worker_threads");
          global.window=global;
          global.document={hidden:false,body:{},addEventListener(){},getElementById(){return {};}};
          parentPort.on("message", code => {
            try { parentPort.postMessage({value:(0,eval)(code)}); }
            catch(error) { parentPort.postMessage({error:String(error)}); }
          });
        `, {eval:true});
        workers.push(this.worker);
      }
      this.context = vm.createContext({TextEncoder, TextDecoder, performance, atob,
        document:{hidden:false,body:{},addEventListener(){},getElementById(){return {};}}});
      this.context.window=this.context;
    }
    loadHTML() {}
    present() { return new Promise(resolve => {dismiss=resolve;}); }
    async evaluateJavaScript(code) {
      if (repeatChoice && code === "performance.now()") return ticks++ * 310000;
      if (repeatChoice === 4 && code.startsWith("setTimeout(")) return true;
      if (this.primary && code.startsWith("sample(") && samples++ === stopAfter) {
        if (this.worker) code = "window.stopped=true;" + code;
        else this.context.stopped = true;
      }
      if (this.worker) {
        const result = new Promise((resolve,reject) => this.worker.once("message", msg =>
          msg.error ? reject(Error(msg.error)) : resolve(msg.value)));
        this.worker.postMessage(code);
        const value = await result;
        if (code.startsWith("document.body.innerHTML")) dismiss();
        return value;
      }
      const value=vm.runInContext(code,this.context);
      if (code.startsWith("document.body.innerHTML")) dismiss();
      return value;
    }
  }
  await vm.runInNewContext("(async()=>{"+pkg.script+"})()",{Alert,WebView,Date,
    FileManager:{local:()=>files}, Device:{isDischarging:()=>!plugged,batteryLevel:()=>repeatChoice ? (ticks >= 6 ? 0.80 : 1) : -1,systemVersion:()=>"test-os",screenBrightness:()=>1,volume:()=>1,isCharging:()=>false,isFullyCharged:()=>false},
    Script:{complete(){}},Pasteboard:{copyString(text){report = JSON.parse(text);}}});
  await Promise.all(workers.map(worker => worker.terminate()));
  if (repeatChoice) {
    assert.deepEqual(saved.at(-1),report);
    assert.equal(report.stop,plugged ? "unplugged state unconfirmed" : "80% cutoff reached");
    if (!plugged) {
      assert.ok(saved.some(r => r.stop === "in progress" && r.blocks.length > 0));
      assert.equal(report.blocks.reduce((n,b)=>n+b.requests,0),report.requests);
      assert.equal(report.requests > 0,repeatChoice === 3);
    }
  }
  return report;
}
await trial(Infinity,1,3);
await trial(Infinity,1,4);
await trial(Infinity,1,3,true);
console.log("Repeat inference and idle trials, block saves, battery cutoff and unplugged check passed.");
const stopped = await trial(10);
assert.equal(stopped.requests,10,JSON.stringify(stopped));
assert.equal(stopped.inputTokens,560);
assert.equal(stopped.outputTokens,80);
assert.equal(stopped.stop,"stopped or backgrounded");
assert.equal(stopped.batteryDropPercentagePoints,null);
assert.equal(stopped.device.osVersion,"test-os");
assert.equal(stopped.device.model,null);
assert.equal(stopped.brightnessStartPercent,100);
assert.equal(stopped.volumeEndPercent,100);
assert.equal(stopped.conditions,"music playing");
assert.ok(stopped.elapsedMs >= stopped.inferenceMs && stopped.inferenceMs > 0);
assert.equal(stopped.requestsPerSecond,1000*stopped.requests/stopped.elapsedMs);
const timed = await trial(Infinity);
assert.equal(timed.stop,"time limit",JSON.stringify(timed));
assert.ok(timed.elapsedMs >= 30000 && timed.requests > 0);
assert.equal(timed.inputTokens,56 * timed.requests);
assert.equal(timed.outputTokens,8 * timed.requests);
console.log(JSON.stringify(timed));

for (const count of [2,3]) {
  const result = await trial(Infinity,count);
  assert.equal(result.stop,"time limit",JSON.stringify(result));
  assert.equal(result.instances.length,count);
  assert.ok(result.instances.every(instance => instance.requests > 0 &&
    instance.outputTokens === 8*instance.requests));
  assert.equal(result.requests,result.instances.reduce((sum,i)=>sum+i.requests,0));
  assert.equal(result.outputTokens,8*result.requests);
  assert.ok(result.overlapMs > 0 && result.overlapMs <= result.elapsedMs);
  assert.ok(result.peakConcurrent >= 2 && result.peakConcurrent <= count);
  console.log(JSON.stringify(result));
}
