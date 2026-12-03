// Scriptable host. The WebView holds one model and clears its attention cache per request.
const choose = new Alert();
choose.title = "Archon inference load test";
choose.message = "Runs repeated near-full-context requests on this phone. Keep Scriptable open. Stop at any time.";
for (const label of ["30 seconds", "2 minutes", "10 minutes"]) choose.addAction(label);
choose.addCancelAction("Cancel");
const choice = await choose.presentAlert();
if (choice >= 0) await benchmark([30, 120, 600][choice]);
Script.complete();

async function benchmark(seconds) {
  const view = new WebView();
  await view.loadHTML(`<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{background:#181417;color:#fff3eb;font:1.3rem system-ui;padding:1rem}button{font:inherit;padding:.8rem}</style>
    <h1>Archon load test</h1><p id="progress">Preparing the weights…</p>
    <button onclick="window.stopped=true;this.disabled=true">Stop run</button>`);
  const engine = ENGINE_SOURCE;
  await view.evaluateJavaScript(engine + `
    const tensors = weights.map(w => new Float32Array(Uint8Array.from(atob(w), c => c.charCodeAt(0)).buffer));
    function request(prompt) {
      const stats = {};
      const start = performance.now();
      const text = generate(prompt, tensors, merges, stats);
      return {...stats, text, ms: performance.now() - start};
    }
    if (request("Answer:").text !== "acal o o ") throw Error("Reference output mismatch");
    window.sample = function(index) {
      if (window.stopped || document.hidden) return null;
      // Each character below stays one token with the published tokenizer.
      const result = request("Q".repeat(54) + String(index % 10));
      return {...result, endedAt:performance.now()};
    };
    document.addEventListener("visibilitychange", () => { if (document.hidden) window.stopped=true; });
    true;
  `);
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
  const startedAt = new Date().toISOString();
  const start = await view.evaluateJavaScript("performance.now()");
  let elapsedMs = 0;
  const times = [];
  let stop = "time limit", outputTokens = 0, inputTokens = 0, updated = -1;
  try {
    while (elapsedMs < seconds * 1000) {
      if (closed) { stop = "dismissed"; break; }
      const sample = await view.evaluateJavaScript("sample(" + times.length + ")");
      if (!sample) { stop = "stopped or backgrounded"; break; }
      elapsedMs = sample.endedAt - start;
      times.push(sample.ms);
      outputTokens += sample.outputTokens;
      inputTokens += sample.inputTokens;
      const elapsed = Math.floor(elapsedMs / 1000);
      if (elapsed !== updated && !closed) {
        updated = elapsed;
        const status = elapsed + " / " + seconds + " seconds · " + times.length + " requests";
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
  const report = {reportVersion:2, startedAt, pilot:"BPE 94528 F32", requestedSeconds:seconds, elapsedMs, stop,
    requests:times.length, inputTokens, outputTokens,
    inferenceMs:times.reduce((sum, ms) => sum + ms, 0),
    requestsPerSecond:elapsedMs > 0 ? 1000*times.length/elapsedMs : null,
    outputTokensPerWallSecond:elapsedMs ? outputTokens*1000/elapsedMs : null,
    medianRequestMs:quantile(.5), p95RequestMs:quantile(.95),
    comparisonWindowRequests:windowSize, firstMeanMs:mean(times.slice(0,windowSize)),
    lastMeanMs:windowSize ? mean(times.slice(-windowSize)) : null,
    device, brightnessStartPercent:brightnessStart, brightnessEndPercent:percentage("screenBrightness"),
    batteryStart:before, batteryEnd:after,
    batteryDropPercentagePoints:before.percent !== null && after.percent !== null ? before.percent-after.percent : null,
    temperatureC:null, peakMemoryBytes:null, joules:null};
  if (!closed) {
    try { await view.evaluateJavaScript("document.body.innerHTML='<h1>Finished</h1><p>Tap Done to see and copy your report.</p>'"); } catch {}
  }
  await screen;
  const result = new Alert();
  result.title = "Inference load report";
  result.message = (elapsedMs/1000).toFixed(2) + " seconds · " + times.length + " requests · " +
    outputTokens + " output tokens. Copy the report for device readings and timing details.";
  result.addAction("Copy report"); result.addCancelAction("Done");
  if (await result.presentAlert() === 0) Pasteboard.copyString(JSON.stringify(report,null,2));
}
