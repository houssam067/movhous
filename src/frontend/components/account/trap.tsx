import { TRAP } from "@/shared/lib/account";

/** A field that people neither see nor reach. A program that fills in every field gives itself away. */
export const Trap = () => <input type="text" name={TRAP} tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />;

/** What is in it, to send along with the form. */
export const trapped = (form: HTMLFormElement | null) => ({ [TRAP]: (form?.elements.namedItem(TRAP) as HTMLInputElement | null)?.value ?? "" });
