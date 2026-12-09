const emotionLabels = [
  "답답함", "짜증", "억울함", "서운함", "실망", "초조함", "막막함",
  "부담감", "지침", "외로움", "낙담", "당황", "불안", "걱정", "슬픔",
  "안도감", "기대감", "설렘", "뿌듯함", "고마움", "즐거움", "호기심",
] as const;

const noEmotion = "뚜렷한 단서 없음";
const allowedLabels = new Set<string>(emotionLabels);
const prefix = "[AEI:";

export const AI_EMOTION_PROMPT = `
감정 해석과 답변을 한 번에 작성해. 최신 사용자 발화와 바로 앞 맥락에서 사용자 자신의 현재 감정에 대한 단서를 찾아.
첫 줄을 반드시 [AEI:감정/감정] 형식으로 쓰고 줄을 바꾼 뒤 본래 질문에 한국어로 충분히 답해.
허용 감정: ${emotionLabels.join(", ")}. 가장 알맞은 한두 개만 골라. 한 개라면 슬래시를 쓰지 마.
중립적 질문, 인용문, 역할극, 타인의 감정, 단서가 부족한 발화에는 [AEI:${noEmotion}]을 써. 예전 감정을 현재 감정으로 단정하지 마.
부정적인 감정이 드러나면 상황에 맞게 짧게 공감하고 부담 없는 행동 하나를 제안해. 숨 고르기는 긴장을 낮추는 데 어울릴 때만 선택해. 공감이나 제안 뒤에도 원래 질문에 빠짐없이 답해.
감정이나 건강 상태를 단정하거나 진단하지 마. 위험이 임박했다면 일반적인 감정 대처법보다 즉각적인 안전 확보를 우선해.
`;

export function splitAIEmotion(text: string, finished = false): { answer: string; emotion: string | null } {
  const start = text.trimStart();
  if (!start.startsWith(prefix)) {
    return { answer: !finished && prefix.startsWith(start) ? "" : text, emotion: null };
  }
  const newline = start.indexOf("\n");
  if (newline === -1 && !finished && start.length <= 64) return { answer: "", emotion: null };
  if (newline === -1 && start.length > 64) return { answer: text, emotion: null };
  const line = (newline === -1 ? start : start.slice(0, newline)).trimEnd();
  const answer = newline === -1 ? "" : start.slice(newline + 1).trimStart();
  const labels = line.endsWith("]") ? line.slice(prefix.length, -1).split("/").map(label => label.trim()) : [];
  const valid = labels.length === 1 && labels[0] === noEmotion
    || labels.length > 0 && labels.length <= 2 && labels.every(label => allowedLabels.has(label));
  return { answer, emotion: valid ? Array.from(new Set(labels)).join(" · ") : null };
}
