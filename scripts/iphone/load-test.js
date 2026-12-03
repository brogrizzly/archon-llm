// Scriptable host. The WebView holds one model and clears its attention cache per request.
const choose = new Alert();
choose.title = "Archon inference load test";
choose.message = "Runs repeated near-full-context requests on this phone. Keep Scriptable open. Stop at any time.";
for (const label of ["30 seconds", "2 minutes", "10 minutes", "Repeat · Archon until 80%", "Repeat · idle until 80%", "Copy last repeat report"]) choose.addAction(label);
choose.addTextField("Optional conditions, e.g. music playing, indoors", "");
choose.addCancelAction("Cancel");
const choice = await choose.presentAlert();
if (choice === 5) {
  const files = FileManager.local();
  const directory = files.joinPath(files.documentsDirectory(), "Archon battery trials");
  const names = files.fileExists(directory) ? files.listContents(directory).filter(n => n.endsWith(".json")).sort() : [];
  const alert = new Alert();
  alert.title = names.length ? "Latest repeat report copied" : "No repeat report yet";
  if (names.length) Pasteboard.copyString(files.readString(files.joinPath(directory,names[names.length-1])));
  alert.addAction("Done"); await alert.presentAlert();
} else if (choice === 3 || choice === 4) {
  await benchmark(null, 1, choose.textFieldValue(0).slice(0,160), choice === 4 ? "idle" : "inference");
} else if (choice >= 0) {
  const systems = new Alert();
  systems.title = "Concurrent Archon instances";
  systems.message = "Each instance loads its own model. Keep other apps and music as you normally use them.";
  for (const count of [1,2,3]) systems.addAction(String(count));
  systems.addCancelAction("Cancel");
  const selection = await systems.presentAlert();
  if (selection >= 0) await benchmark([30, 120, 600][choice], selection + 1, choose.textFieldValue(0).slice(0,160));
}
Script.complete();

async function benchmark(seconds, count, conditions, repeat = null) {
  const view = new WebView();
  await view.loadHTML(`<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{background:#181417;color:#fff3eb;font:1.3rem system-ui;padding:1rem}button{font:inherit;padding:.8rem}</style>
    <h1>Archon load test</h1><p id="progress">Preparing the weights…</p>
    <button onclick="window.stopped=true;this.disabled=true">Stop run</button>`);
  const engine = ENGINE_SOURCE;
  const views = [view];
  for (let i = 1; i < count; i++) {
    const worker = new WebView();
    await worker.loadHTML("<html></html>");
    views.push(worker);
  }
  if (repeat !== "idle") await Promise.all(views.map((worker, lane) => worker.evaluateJavaScript(engine + `
    const tensors = weights.map(w => new Float32Array(Uint8Array.from(atob(w), c => c.charCodeAt(0)).buffer));
    function request(prompt) {
      const stats = {};
      const start = performance.now();
      const text = generate(prompt, tensors, merges, stats);
      const end = performance.now();
      return {...stats, text, ms:end-start, begin:performance.timeOrigin+start, end:performance.timeOrigin+end};
    }
    if (request("Answer:").text !== "acal o o ") throw Error("Reference output mismatch");
    window.sample = function(index) {
      if (${lane === 0} && (window.stopped || document.hidden)) return null;
      // Each character below stays one token with the published tokenizer.
      const result = request("Q".repeat(54) + String(index % 10));
      return {...result, endedAt:performance.now()};
    };
    document.addEventListener("visibilitychange", () => { if (document.hidden) window.stopped=true; });
    true;
  `)));
  if (repeat === "idle") await view.evaluateJavaScript(
    "document.addEventListener('visibilitychange',()=>{if(document.hidden)window.stopped=true});true");
  let closed = false;
  const screen = view.present().finally(() => { closed = true; });
  function readDevice(method) {
    try { return Device[method]() ?? null; } catch { return null; }
  }
  function percentage(method) {
    const level = readDevice(method);
    return Number.isFinite(level) && level >= 0 && level <= 1 ? Math.round(level * 100) : null;
  }
  function battery() {
    return {percent:percentage("batteryLevel"), charging:readDevice("isCharging"),
      full:readDevice("isFullyCharged"), discharging:readDevice("isDischarging")};
  }
  const device = {model:readDevice("model"), system:readDevice("systemName"),
    osVersion:readDevice("systemVersion"), screenScale:readDevice("screenScale")};
  const before = battery();
  const brightnessStart = percentage("screenBrightness");
  const volumeStart = percentage("volume");
  const startedAt = new Date().toISOString();
  const blocks = [];
  let blockStart = 0, blockRequests = 0, blockTokens = 0, blockBattery = before;
  let journal, files;
  if (repeat) {
    files = FileManager.local();
    const directory = files.joinPath(files.documentsDirectory(), "Archon battery trials");
    if (!files.fileExists(directory)) files.createDirectory(directory,true);
    journal = files.joinPath(directory,startedAt.replace(/:/g,"-") + ".json");
  }
  function checkpoint(reason, elapsed, requests, tokens, reading) {
    if (elapsed > blockStart) {
      blocks.push({seconds:(elapsed-blockStart)/1000, requests:requests-blockRequests,
        outputTokens:tokens-blockTokens, batteryStart:blockBattery, batteryEnd:reading,
        brightnessPercent:percentage("screenBrightness"), volumePercent:percentage("volume")});
      blockStart=elapsed; blockRequests=requests; blockTokens=tokens; blockBattery=reading;
    }
    files.writeString(journal,JSON.stringify({startedAt,mode:repeat,conditions,device,
      cutoffPercent:80,stop:reason,elapsedMs:elapsed,requests,outputTokens:tokens,blocks},null,2));
  }
  function batteryStop(reading) {
    if (reading.percent === null) return "battery reading unavailable";
    if (reading.charging === true || reading.discharging !== true) return "unplugged state unconfirmed";
    return reading.percent <= 80 ? "80% cutoff reached" : null;
  }
  const start = await view.evaluateJavaScript("performance.now()");
  let elapsedMs = 0;
  const times = [];
  const instances = views.map((_,i) => ({instance:i+1, requests:0, outputTokens:0}));
  function roundsCompleted() { return instances.reduce((n,i)=>n+i.requests,0); }
  let inferenceMs = 0;
  let overlapMs = 0, peakConcurrent = 0, rounds = 0;

  let stop = "time limit", outputTokens = 0, inputTokens = 0, updated = -1;
  try {
    if (repeat) {
      stop = batteryStop(before);
      checkpoint(stop || "in progress",0,0,0,before);
    }
    while (repeat ? !stop : elapsedMs < seconds * 1000) {
      if (closed) { stop = "dismissed"; break; }
      let batch;
      if (repeat === "idle") {
        const active = await view.evaluateJavaScript(
          "setTimeout(()=>completion(!window.stopped && !document.hidden),1000)",true);
        batch = active ? [] : [null];
      } else batch = await Promise.all(views.map(worker =>
        worker.evaluateJavaScript("sample(" + rounds + ")")));
      const events = [];
      for (const [lane, sample] of batch.entries()) {
        if (!sample) continue;
        instances[lane].requests++;
        instances[lane].outputTokens += sample.outputTokens;
        inferenceMs += sample.ms;
        if (!repeat) times.push(sample.ms);
        outputTokens += sample.outputTokens;
        inputTokens += sample.inputTokens;
        events.push([sample.begin,1],[sample.end,-1]);
      }
      events.sort((a,b) => a[0]-b[0] || a[1]-b[1]);
      let active = 0, previous = 0;
      for (const [time, delta] of events) {
        if (active >= 2) overlapMs += time - previous;
        active += delta;
        peakConcurrent = Math.max(peakConcurrent,active);
        previous = time;
      }
      rounds++;
      elapsedMs = (await view.evaluateJavaScript("performance.now()")) - start;
      if (batch.some(sample => !sample)) { stop = "stopped or backgrounded"; break; }
      const elapsed = Math.floor(elapsedMs / 1000);
      if (elapsed !== updated && !closed) {
        updated = elapsed;
        if (repeat) {
          const reading = battery();
          stop = batteryStop(reading);
          if (elapsedMs-blockStart >= 600000) checkpoint(stop || "in progress",elapsedMs,roundsCompleted(),outputTokens,reading);
        }
        const status = elapsed + (repeat ? " seconds · " + repeat + " to 80%" : " / " + seconds + " seconds") + " · " + roundsCompleted() + " requests";
        await view.evaluateJavaScript("document.getElementById('progress').textContent=" + JSON.stringify(status));
      }
    }
  } catch (error) { stop = closed ? "dismissed" : String(error); }
  // If dismissed, retain the measured time through the last completed request.
  if (!closed) {
    try { elapsedMs = (await view.evaluateJavaScript("performance.now()")) - start; } catch {}
  }
  const after = battery();
  const sorted = [...times].sort((a,b) => a-b);
  const quantile = q => sorted.length ? sorted[Math.ceil(q * sorted.length)-1] : null;
  const mean = a => a.length ? a.reduce((x,y) => x+y,0)/a.length : null;
  const windowSize = Math.min(10, Math.floor(times.length/2));
  const report = {reportVersion:4, mode:repeat || "timed", instances, overlapMs, peakConcurrent, startedAt, pilot:"BPE 94528 F32", requestedSeconds:seconds, elapsedMs, stop,
    requests:roundsCompleted(), inputTokens, outputTokens,
    inferenceMs,
    requestsPerSecond:elapsedMs > 0 ? 1000*roundsCompleted()/elapsedMs : null,
    outputTokensPerWallSecond:elapsedMs ? outputTokens*1000/elapsedMs : null,
    medianRequestMs:quantile(.5), p95RequestMs:quantile(.95),
    comparisonWindowRequests:windowSize, firstMeanMs:mean(times.slice(0,windowSize)),
    lastMeanMs:windowSize ? mean(times.slice(-windowSize)) : null,
    conditions, volumeStartPercent:volumeStart, volumeEndPercent:percentage("volume"),
    device, brightnessStartPercent:brightnessStart, brightnessEndPercent:percentage("screenBrightness"),
    batteryStart:before, batteryEnd:after,
    batteryDropPercentagePoints:before.percent !== null && after.percent !== null ? before.percent-after.percent : null,
    temperatureC:null, peakMemoryBytes:null, joules:null};
  if (repeat) {
    checkpoint(stop,elapsedMs,roundsCompleted(),outputTokens,after);
    report.blocks = blocks;
    files.writeString(journal,JSON.stringify(report,null,2));
  }
  if (!closed) {
    try { await view.evaluateJavaScript("document.body.innerHTML='<h1>Finished</h1><p>Tap Done to see and copy your report.</p>'"); } catch {}
  }
  await screen;
  const result = new Alert();
  result.title = "Inference load report";
  result.message = (elapsedMs/1000).toFixed(2) + " seconds · " + roundsCompleted() + " requests · " +
    outputTokens + " output tokens. Copy the report for device readings and timing details.";
  result.addAction("Copy report"); result.addCancelAction("Done");
  if (await result.presentAlert() === 0) Pasteboard.copyString(JSON.stringify(report,null,2));
}
