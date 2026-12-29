import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TitleReveal } from "@/frontend/components/motion/title-reveal";

const words = (text: string) => [...renderToStaticMarkup(TitleReveal({ text }) as never).matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map((m) => m[1].replace(/\u00a0/g, "~"));

describe("title reveal", () => {
  it("keeps French punctuation with its word, with a normal or a fixed space", () => {
    expect(words("Avengers : Doomsday")).toEqual(["Avengers~:", "Doomsday"]);
    expect(words("Avengers\u00a0: Doomsday")).toEqual(["Avengers~:", "Doomsday"]);
    expect(words("Dites « oui » !")).toEqual(["Dites", "«~oui~»~!"]);
  });
  it("leaves English titles as they are", () => {
    expect(words("Avengers: Doomsday")).toEqual(["Avengers:", "Doomsday"]);
  });
});
