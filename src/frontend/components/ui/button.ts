const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 py-2 text-base font-bold press press-grow disabled:opacity-50";

const variants = {
  primary: "bg-accent text-white hover:bg-accent-hot",
  light: "bg-snow text-ink hover:bg-snow/85",
  ghost: "bg-snow/15 text-snow backdrop-blur-sm hover:bg-snow/25",
  outline: "border border-snow/35 text-snow hover:border-snow hover:bg-snow/10",
} as const;

export const button = (variant: keyof typeof variants = "ghost", extra = "") => `${base} ${variants[variant]} ${extra}`;

export const iconButton =
  "icon-button inline-flex size-11 shrink-0 items-center justify-center rounded-full text-snow press hover:bg-snow/15 disabled:opacity-40 disabled:hover:bg-transparent";

/** What is chosen turns white everywhere: tabs, chips and switches. Red is kept for the main action and "you are here". */
export const chip =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-snow/15 px-4 font-semibold press hover:border-snow hover:bg-snow/8 active:bg-snow/15 aria-pressed:border-snow aria-pressed:bg-snow aria-pressed:text-ink aria-[current=page]:border-snow aria-[current=page]:bg-snow aria-[current=page]:text-ink";

/** Stands where the main button would be when there is nothing to press. No surface, so it does not look like a button. */
export const noAction = "inline-flex min-h-11 items-center gap-2 pe-3 font-semibold text-snow/80 max-sm:ps-0!";

/** One line in the place of a section that has nothing to show. */
export const quiet = "rounded-panel border border-line bg-pit px-5 py-4 text-mute";

/** Buttons under a title. On phones the main one takes the full width and the others share the next line. */
export const actionRow = "flex flex-wrap gap-2.5 sm:gap-3 md:max-lg:gap-2.5 md:max-lg:[&>*]:px-4 max-sm:[&>*]:flex-auto max-sm:[&>*]:whitespace-nowrap max-sm:[&>*]:px-2.5 max-sm:[&>*:first-child]:basis-full";

/** An action whose words are in a .label. On phones only the icon is drawn, and the label stays for assistive technology. */
export const compactAction = "max-sm:size-11 max-sm:flex-none! max-sm:px-0! max-sm:rounded-full max-sm:[&>.label]:sr-only";

/** Fields: text boxes and lists look alike on the page and on a panel. */
export const field =
  "h-12 w-full rounded-md border border-snow/15 bg-snow/6 font-semibold text-snow transition-colors duration-200 hover:border-snow/50 focus-visible:border-snow";

/** The heading of a section or a row. */
export const sectionTitle = "type-title text-xl sm:text-2xl";
