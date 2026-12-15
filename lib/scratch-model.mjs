const context = 16;
const embedding = 12;
const hiddenSize = 48;
const start = 0;
const stop = 1;
const unknown = 2;
export const maxArtifactSize = 750_000;

export function createModel(characters, random = Math.random, weights) {
  const vocab = [null, null, null, ...characters];
  const ids = new Map(characters.map((char, index) => [char, index + 3]));
  const inputSize = context * embedding;
  const table = vocab.length * embedding;
  const projection = table + hiddenSize * inputSize;
  const bias = projection + vocab.length * hiddenSize;
  const size = bias + vocab.length;
  const params = weights ?? Float32Array.from({ length: size }, (_, i) => i >= bias ? 0 : (random() - 0.5) * 0.16);
  if (params.length !== size) throw new Error("Invalid model dimensions");
  const inputs = new Float32Array(inputSize);
  const hidden = new Float32Array(hiddenSize);
  const scores = new Float32Array(vocab.length);
  const gradient = new Float32Array(hiddenSize);
  const inputGradient = new Float32Array(inputSize);

  function forward(window) {
    for (let i = 0; i < context; i++) {
      const offset = window[i] * embedding;
      inputs.set(params.subarray(offset, offset + embedding), i * embedding);
    }
    for (let h = 0; h < hiddenSize; h++) {
      let sum = 0;
      const offset = table + h * inputSize;
      for (let i = 0; i < inputSize; i++) sum += inputs[i] * params[offset + i];
      hidden[h] = Math.tanh(sum);
    }
    for (let token = 0; token < vocab.length; token++) {
      let sum = params[bias + token];
      const offset = projection + token * hiddenSize;
      for (let h = 0; h < hiddenSize; h++) sum += hidden[h] * params[offset + h];
      scores[token] = sum;
    }
    return scores;
  }

  function step(window, target, rate = 0) {
    forward(window);
    const peak = Math.max(...scores);
    let total = 0;
    for (let t = 0; t < scores.length; t++) total += Math.exp(scores[t] - peak);
    const loss = peak + Math.log(total) - scores[target];
    if (!rate) return loss;

    gradient.fill(0);
    inputGradient.fill(0);
    for (let t = 0; t < vocab.length; t++) {
      const delta = Math.exp(scores[t] - peak) / total - Number(t === target);
      const offset = projection + t * hiddenSize;
      for (let h = 0; h < hiddenSize; h++) {
        gradient[h] += delta * params[offset + h];
        params[offset + h] -= rate * delta * hidden[h];
      }
      params[bias + t] -= rate * delta;
    }
    for (let h = 0; h < hiddenSize; h++) {
      const delta = gradient[h] * (1 - hidden[h] ** 2);
      const offset = table + h * inputSize;
      for (let i = 0; i < inputSize; i++) {
        inputGradient[i] += delta * params[offset + i];
        params[offset + i] -= rate * delta * inputs[i];
      }
    }
    for (let i = 0; i < inputSize; i++) {
      params[window[Math.floor(i / embedding)] * embedding + i % embedding] -= rate * inputGradient[i];
    }
    return loss;
  }

  function * examples(question, answer) {
    const prefix = encode(formatQuestion(question));
    const sequence = [...prefix, ...encode(answer), stop];
    const window = Array(context).fill(start);
    for (const [index, token] of sequence.entries()) {
      if (index >= prefix.length) yield { window: [...window], token };
      window.shift();
      window.push(token);
    }
  }

  function encode(text) { return Array.from(text.normalize("NFC"), char => ids.get(char) ?? unknown); }

  function answer(question, limit = 160) {
    const window = [...Array(context).fill(start), ...encode(formatQuestion(question))].slice(-context);
    const visited = new Set();
    let result = "";
    for (let i = 0; i < limit; i++) {
      const key = window.join(",");
      if (visited.has(key)) break;
      visited.add(key);
      forward(window);
      let best = stop;
      for (let t = 3; t < vocab.length; t++) if (scores[t] > scores[best]) best = t;
      if (best === stop) break;
      result += vocab[best];
      window.shift();
      window.push(best);
    }
    return result.trim();
  }

  function exportModel() {
    const bytes = Buffer.alloc(params.length * 4);
    for (let i = 0; i < params.length; i++) bytes.writeFloatLE(params[i], i * 4);
    return { version: 1, characters, weights: bytes.toString("base64") };
  }

  return { examples, step, answer, exportModel };
}

export function formatQuestion(question) { return `${question.trim()}\n`; }

export function loadModel(artifact) {
  const characters = artifact?.characters;
  if (artifact?.version !== 1 || !Array.isArray(characters) || characters.length < 2 || characters.length > 1024 ||
    new Set(characters).size !== characters.length || !characters.every(char => typeof char === "string" && [...char].length === 1) ||
    typeof artifact.weights !== "string" || artifact.weights.length > maxArtifactSize || !/^[A-Za-z0-9+/]+={0,2}$/.test(artifact.weights)) {
    throw new Error("Invalid model artifact");
  }
  const bytes = Buffer.from(artifact.weights, "base64");
  if (bytes.length % 4 || bytes.toString("base64") !== artifact.weights) throw new Error("Invalid model weights");
  const weights = new Float32Array(bytes.length / 4);
  for (let i = 0; i < weights.length; i++) {
    const value = bytes.readFloatLE(i * 4);
    if (!Number.isFinite(value) || Math.abs(value) > 1000) throw new Error("Invalid model weight");
    weights[i] = value;
  }
  return createModel(characters, undefined, weights);
}
