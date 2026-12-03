// Fixed architecture of the published, 94,528-parameter BPE checkpoint.
// Process one token at a time, retaining earlier keys and values within this run.
function generate(prompt, tensors, merges, stats) {
  if (!prompt.trim()) throw Error("Enter a short prompt.");
  if (!prompt.isWellFormed()) throw Error("The prompt contains incomplete Unicode.");
  const raw = new TextEncoder().encode(prompt);
  if (raw.length > 256) throw Error("Use at most 256 bytes of text.");
  let tokens = Array.from(raw);
  const pieces = Array.from({length: 256}, (_, byte) => [byte]);
  for (const [left, right, merged] of merges) {
    pieces[merged] = pieces[left].concat(pieces[right]);
    const next = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] === left && tokens[i + 1] === right) {
        next.push(merged);
        i++;
      } else next.push(tokens[i]);
    }
    tokens = next;
  }
  tokens.unshift(256);
  if (tokens.length >= 64) throw Error("Shorten the prompt to leave room for an answer.");

  function project(matrix, vector) {
    const width = vector.length;
    const result = new Float32Array(matrix.length / width);
    for (let row = 0; row < result.length; row++) {
      let sum = 0;
      for (let col = 0; col < width; col++) sum += matrix[row * width + col] * vector[col];
      result[row] = sum;
    }
    return result;
  }
  function norm(x, weight) {
    const scale = 1 / Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length + 1e-6);
    return x.map((v, i) => v * scale * weight[i]);
  }
  function rotate(heads, position) {
    for (let i = 0; i < heads.length; i += 2) {
      const angle = position / Math.pow(10000, (i % 16) / 16);
      const a = heads[i], b = heads[i + 1];
      heads[i] = a * Math.cos(angle) - b * Math.sin(angle);
      heads[i + 1] = a * Math.sin(angle) + b * Math.cos(angle);
    }
  }
  const cache = [[], []];
  function forward(token, position) {
    let x = tensors[0].slice(token * 64, (token + 1) * 64);
    for (let layer = 0; layer < 2; layer++) {
      const [attNorm, q, k, v, out, ffNorm, gate, up, down] = tensors.slice(1 + layer * 9, 10 + layer * 9);
      const normalized = norm(x, attNorm);
      const query = project(q, normalized), key = project(k, normalized);
      rotate(query, position);
      rotate(key, position);
      const history = cache[layer];
      history.push({key, value: project(v, normalized)});
      const attended = new Float32Array(64);
      for (let head = 0; head < 4; head++) {
        const kv = Math.floor(head / 2) * 16;
        const scores = history.map(entry => {
          let dot = 0;
          for (let j = 0; j < 16; j++) dot += query[head * 16 + j] * entry.key[kv + j];
          return dot / 4;
        });
        const peak = Math.max(...scores);
        const weights = scores.map(score => Math.exp(score - peak));
        const total = weights.reduce((a, b) => a + b, 0);
        for (let j = 0; j < 16; j++) {
          attended[head * 16 + j] = history.reduce((sum, entry, t) =>
            sum + weights[t] * entry.value[kv + j] / total, 0);
        }
      }
      const att = project(out, attended);
      x = x.map((a, i) => a + att[i]);
      const hidden = norm(x, ffNorm);
      const g = project(gate, hidden), u = project(up, hidden);
      const update = project(down, g.map((a, i) => a / (1 + Math.exp(-a)) * u[i]));
      x = x.map((a, i) => a + update[i]);
    }
    return x;
  }
  if (stats) Object.assign(stats, {inputTokens: tokens.length, outputTokens: 0});
  let state;
  for (let pos = 0; pos < tokens.length; pos++) state = forward(tokens[pos], pos);
  const bytes = [];
  for (let step = 0; step < 8 && tokens.length < 64; step++) {
    const logits = project(tensors[0], norm(state, tensors[19]));
    const id = logits.indexOf(Math.max(...logits));
    if (id === 257) break;
    if (!pieces[id]) throw Error("The model generated an invalid text token.");
    if (stats) stats.outputTokens++;
    bytes.push(...pieces[id]);
    state = forward(id, tokens.length);
    tokens.push(id);
  }
  return new TextDecoder("utf-8", {fatal: true}).decode(Uint8Array.from(bytes));
}
