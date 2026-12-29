export interface Tone { hue: number; chroma: number }

const BINS = 24;
const STEP = 360 / BINS;
/** Below this a pixel counts as grey. */
const GREY = 0.02;
/** A picture with less colour than this, on average, stays without coloured light. */
const COLOURLESS = 0.008;

const linear = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);

/** Hue in degrees and strength of a colour in OKLab, where equal steps look equal. */
export function hueOf(red: number, green: number, blue: number): Tone {
  const [r, g, b] = [linear(red), linear(green), linear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { hue: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, chroma: Math.hypot(x, y) };
}

const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/**
 * The main colour of some pictures and, if there is one, a second that is clearly different. Each picture is a list of
 * red, green and blue values. Strong colours count more than pale ones, and every picture counts the same.
 */
export function tonesOf(pictures: ArrayLike<number>[]): Tone[] {
  const weight = new Array<number>(BINS).fill(0);
  const strength = new Array<number>(BINS).fill(0);
  for (const pixels of pictures) {
    const share = 1 / (pixels.length / 3) / pictures.length;
    for (let i = 0; i + 2 < pixels.length; i += 3) {
      const { hue, chroma } = hueOf(pixels[i], pixels[i + 1], pixels[i + 2]);
      if (chroma < GREY) continue;
      const bin = Math.floor(hue / STEP) % BINS;
      weight[bin] += chroma * share;
      strength[bin] += chroma * chroma * share;
    }
  }
  if (weight.reduce((a, b) => a + b, 0) < COLOURLESS) return [];
  // A colour rarely falls into one bin only, so its neighbours count too.
  const near = (values: number[], bin: number) => values[(bin + BINS - 1) % BINS] + values[bin] + values[(bin + 1) % BINS];
  const ranked = weight.map((_, bin) => ({ bin, total: near(weight, bin) })).sort((a, b) => b.total - a.total || weight[b.bin] - weight[a.bin]);
  const tone = ({ bin, total }: { bin: number; total: number }): Tone => {
    // Between the bins, towards the stronger neighbour.
    const lean = (weight[(bin + 1) % BINS] - weight[(bin + BINS - 1) % BINS]) / total;
    return { hue: Math.round((bin + 0.5 + lean) * STEP + 360) % 360, chroma: near(strength, bin) / total };
  };
  const main = ranked[0];
  const second = ranked.find(({ bin, total }) => apart(bin * STEP, main.bin * STEP) >= 60 && total >= main.total * 0.2);
  return [tone(main), ...(second ? [tone(second)] : [])];
}

/** The brightness is always the same, so text on the light keeps its contrast. */
export const toneColor = ({ hue, chroma }: Tone) => `oklch(0.36 ${Math.min(0.1, chroma * 1.5).toFixed(3)} ${hue})`;
