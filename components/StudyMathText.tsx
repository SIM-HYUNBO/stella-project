import katex from "katex";
import AITextLinks from "./AITextLinks";
import "katex/dist/katex.min.css";

const mathPattern = /(\\{1,2}\()([^\n]+?)(\\{1,2}\))|(\\{1,2}\[)([\s\S]+?)(\\{1,2}\])|(\$\$)([\s\S]+?)(\$\$)|((?<![\\$])\$)(?![\s$])([^$\n]*?[^\s$])(\$)(?![\d$])/g;
const plainMathSymbols = {
  times: "×", cdot: "·", div: "÷", leq: "≤", geq: "≥", neq: "≠", approx: "≈", pm: "±", rightarrow: "→",
};

function readableMathText(text: string) {
  return text
    .replace(/\\{1,2}(times|cdot|div|leq|geq|neq|approx|pm|rightarrow)(?![a-zA-Z])/g, (_, command) => plainMathSymbols[command])
    .replace(/\\{1,2}(?:d?frac)\{([^{}\n]+)\}\{([^{}\n]+)\}/g, "($1)/($2)");
}

export function studyMathLines(text: string) {
  return text.replace(mathPattern, source => source.replace(/\r?\n/g, " ")).split("\n");
}

export default function StudyMathText({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let offset = 0;
  for (const match of Array.from(text.matchAll(mathPattern))) {
    const start = match.index ?? 0;
    if (offset < start) parts.push(<AITextLinks key={offset} text={readableMathText(text.slice(offset, start))} />);
    const startMark = match[1] || match[4] || match[7] || match[10];
    const source = match[2] || match[5] || match[8] || match[11];
    const formula = startMark.startsWith("\\\\") ? source.replace(/\\\\(?=[a-z])/gi, "\\") : source;
    const displayMode = Boolean(match[4] || match[7]);
    let html: string | undefined;
    if (formula.length <= 1200) {
      try {
        html = katex.renderToString(formula, {
          displayMode, trust: false, strict: "ignore", maxExpand: 100, maxSize: 8,
        });
      } catch {
        // The answer is still readable if the model generates unsupported TeX.
      }
    }
    parts.push(html
      ? <span key={start} className={displayMode ? "block max-w-full overflow-x-auto" : "inline-block max-w-full overflow-x-auto align-middle"} dangerouslySetInnerHTML={{ __html: html }} />
      : <span key={start}>{readableMathText(formula)}</span>);
    offset = start + match[0].length;
  }
  if (offset < text.length) parts.push(<AITextLinks key={offset} text={readableMathText(text.slice(offset))} />);
  return <>{parts}</>;
}
