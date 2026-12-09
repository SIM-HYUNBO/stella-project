export const MAX_TRAINING_LENGTH = 3000;
export const EXAMPLE_TRAINING_TEXT = [
  "와기의 작은 AI가 오늘도 자라요.",
  "와기의 작은 AI가 구름을 바라봐요.",
  "와기의 작은 AI가 내 이야기를 들어요.",
  "와기의 작은 AI가 오늘도 자라요.",
].join("\n");

type Weights = ReadonlyMap<string, number>;

export function trainTinyAI(text: string) {
  const characters = Array.from(text.trim().slice(0, MAX_TRAINING_LENGTH));
  if (characters.length < 2) throw new Error("학습할 글을 두 글자 이상 입력해 줘.");

  const vocabulary = Array.from(new Set(characters));
  const untrainedWeights = new Map(vocabulary.map(character => [character, 1]));
  const transitions = new Map<string, Map<string, number>>();
  for (let index = 1; index < characters.length; index++) {
    const previous = characters[index - 1];
    const next = characters[index];
    let row = transitions.get(previous);
    if (!row) {
      row = new Map();
      transitions.set(previous, row);
    }
    row.set(next, (row.get(next) ?? 0) + 1);
  }

  return {
    before: () => sample(characters[0], untrainedWeights, new Map()),
    after: () => sample(characters[0], untrainedWeights, transitions),
    examples: characters.length - 1,
  };
}

function sample(first: string, untrainedWeights: Weights, transitions: ReadonlyMap<string, Weights>) {
  let state = 12345;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  let previous = first;
  let result = previous;
  for (let index = 0; index < 64; index++) {
    const choices = Array.from(transitions.get(previous) ?? untrainedWeights);
    let total = 0;
    for (const [, weight] of choices) total += weight;
    let cursor = random() * total;
    for (const [character, weight] of choices) {
      cursor -= weight;
      if (cursor < 0) {
        previous = character;
        break;
      }
    }
    result += previous;
  }
  return result;
}
