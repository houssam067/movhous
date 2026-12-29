import { Fragment, type CSSProperties } from "react";

/** A film title that rises word by word. The text itself stays whole for screen readers and for copying. */
export function TitleReveal({ text, delay = 0 }: { text: string; delay?: number }) {
  // French puts a space before : ; ! ? and inside « ». Such a sign stays with its word and never starts a line.
  const words = text.trim().replace(/\s+(?=[:;!?»])|(?<=«)\s+/g, "\u00a0").split(/[^\S\u00a0]+/);
  return words.map((word, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      <span className="title-word" style={{ "--d": `${delay}ms`, "--i": Math.min(i, 6) } as CSSProperties}>{word}</span>
    </Fragment>
  ));
}
