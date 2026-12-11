import katex from "katex";
import AITextLinks from "./AITextLinks";
import "katex/dist/katex.min.css";

const mathPattern = /(\\{1,2}\()([^\n]+?)(\\{1,2}\))|(\\{1,2}\[)([\s\S]+?)(\\{1,2}\])|(\$\$)([\s\S]+?)(\$\$)/g;

export function studyMathLines(text: string) {
  return text.replace(mathPattern, (source, inline) => inline ? source : source.replace(/\r?\n/g, " ")).split("\n");
}

export default function StudyMathText({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let offset = 0;
  for (const match of Array.from(text.matchAll(mathPattern))) {
    const start = match.index ?? 0;
    if (offset < start) parts.push(<AITextLinks key={offset} text={text.slice(offset, start)} />);
    const startMark = match[1] || match[4] || match[7];
    const source = match[2] || match[5] || match[8];
    const formula = startMark.startsWith("\\\\") ? source.replace(/\\\\(?=[a-z])/gi, "\\") : source;
    const displayMode = !match[1];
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
      : <span key={start}>{formula}</span>);
    offset = start + match[0].length;
  }
  if (offset < text.length) parts.push(<AITextLinks key={offset} text={text.slice(offset)} />);
  return <>{parts}</>;
}
