import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createModel, formatQuestion, loadModel } from "../lib/scratch-model.mjs";

async function readExamples(path) {
  const lines = (await readFile(path, "utf8")).replace(/^\uFEFF/, "").split(/\r?\n/);
  return lines.flatMap((line, index) => {
    if (!line.trim()) return [];
    let row;
    try { row = JSON.parse(line); } catch { throw new Error(`${path}:${index + 1} contains invalid JSON`); }
    const question = typeof row?.question === "string" ? row.question.trim().normalize("NFC") : "";
    const answer = typeof row?.answer === "string" ? row.answer.trim().normalize("NFC") : "";
    if (!question || !answer || [...question].length > 240 || [...answer].length > 160) {
      throw new Error(`${path}:${index + 1} needs a question (1–240 characters) and answer (1–160 characters)`);
    }
    return [{ question, answer }];
  });
}

function shuffle(rows) {
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
}

function meanLoss(model, examples, rate) {
  let loss = 0;
  for (const { window, token } of examples) loss += model.step(window, token, rate);
  return loss / examples.length;
}

async function train([trainPath, evaluationPath, output, epochText = "20"]) {
  const epochs = Number(epochText);
  if (!trainPath || !evaluationPath || !output || !Number.isInteger(epochs) || epochs < 1 || epochs > 1000) {
    throw new Error("Usage: node scripts/train-scratch-ai.mjs train.jsonl eval.jsonl model.json [epochs]");
  }
  const [trainingRows, evaluationRows] = await Promise.all([readExamples(trainPath), readExamples(evaluationPath)]);
  if (!trainingRows.length || !evaluationRows.length) throw new Error("Both datasets must include examples");
  const normalizeQuestion = question => question.toLowerCase().replace(/\s+/g, " ");
  const trainingQuestions = new Set(trainingRows.map(row => normalizeQuestion(row.question)));
  if (evaluationRows.some(row => trainingQuestions.has(normalizeQuestion(row.question)))) {
    throw new Error("Evaluation questions must not also appear in training data");
  }
  const characters = [...new Set(trainingRows.flatMap(row => [...formatQuestion(row.question), ...row.answer]))].sort();
  if (characters.length > 1024) throw new Error("Training text exceeds the 1,024-character vocabulary limit");
  const model = createModel(characters);
  const examples = rows => rows.flatMap(row => [...model.examples(row.question, row.answer)]);
  const training = examples(trainingRows);
  const evaluation = examples(evaluationRows);
  const unknownAnswers = evaluation.filter(row => row.token === 2).length;
  console.log(`Training: ${trainingRows.length} rows | Evaluation: ${evaluationRows.length} rows | Vocabulary: ${characters.length}`);
  if (unknownAnswers) console.log(`Evaluation answer characters absent from training: ${unknownAnswers}`);
  console.log(`Before training: validation loss ${meanLoss(model, evaluation).toFixed(4)}`);
  let bestLoss = Infinity;
  let bestEpoch = 0;
  await mkdir(dirname(output), { recursive: true });
  for (let epoch = 1; epoch <= epochs; epoch++) {
    shuffle(training);
    const loss = meanLoss(model, training, 0.045 / Math.sqrt(1 + epoch / 30));
    const validation = meanLoss(model, evaluation);
    if (!Number.isFinite(loss) || !Number.isFinite(validation)) throw new Error("Training diverged");
    if (validation < bestLoss) {
      bestLoss = validation;
      bestEpoch = epoch;
      const temporary = `${output}.${process.pid}.tmp`;
      await writeFile(temporary, JSON.stringify(model.exportModel()), { flag: "wx" });
      await rename(temporary, output);
    }
    console.log(`Epoch ${epoch}/${epochs} | train ${loss.toFixed(4)} | validation ${validation.toFixed(4)}`);
  }
  console.log(`Saved best epoch ${bestEpoch} to ${output}`);
}

try {
  const args = process.argv.slice(2);
  if (args[0] === "--ask") {
    if (!args[1] || !args[2]) throw new Error('Usage: node scripts/train-scratch-ai.mjs --ask model.json "question"');
    const model = loadModel(JSON.parse(await readFile(args[1], "utf8")));
    console.log(model.answer(args[2]) || "(empty answer)");
  } else await train(args);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
