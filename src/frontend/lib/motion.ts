/**
 * The motion presets, for the few places that animate from code. Everything else uses the same numbers from
 * styles/motion.css; a unit test keeps the two in step.
 *
 * Four curves: "curtain" for things that open or travel, "settle" for things that arrive, "leave" for things
 * that go, "spring" for small things that were pressed. Leaving is always quicker than arriving.
 */
export const EASE = {
  curtain: [0.7, 0, 0.2, 1],
  settle: [0.2, 0.7, 0.2, 1],
  leave: [0.4, 0, 1, 1],
  spring: [0.3, 1.7, 0.5, 1],
} as const;

/** Milliseconds. */
export const TIME = { micro: 160, button: 200, card: 320, window: 420, hero: 900 } as const;

const seconds = (ms: number) => ms / 1000;

/** The same curve as CSS and the Web Animations API write it. */
export const cssEase = (ease: keyof typeof EASE) => `cubic-bezier(${EASE[ease].join(", ")})`;

/** Presets for Motion components: `<m.div {...slide(-8)} />` inside AnimatePresence. */
export const fade = (ms: number = TIME.micro) => ({
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: seconds(ms), ease: EASE.settle } },
  exit: { opacity: 0, transition: { duration: seconds(ms * 0.7), ease: EASE.leave } },
});

export const slide = (y: number, ms: number = TIME.button) => ({
  initial: { opacity: 0, y },
  animate: { opacity: 1, y: 0, transition: { duration: seconds(ms), ease: EASE.settle } },
  exit: { opacity: 0, y: y / 2, transition: { duration: seconds(ms * 0.7), ease: EASE.leave } },
});

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
