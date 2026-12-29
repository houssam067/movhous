import { primaryNav, inSection } from "@/frontend/components/layout/nav-links";

/** Pages that stand beside each other, in the order in which their links are drawn. */
const ROWS = [["my-list", "favorites", "history"], ["login", "signup"], ["profiles", "profiles/new"]];

const parts = (path: string) => path.split("/").filter(Boolean);

/** Which way a page lies from another one: 1 further on, -1 back. As the links are ordered, or by how deep it lies. */
export function wayTo(from: string, to: string): 1 | -1 {
  const [lang, ...a] = parts(from);
  const b = parts(to).slice(1);
  const [here, there] = [a.join("/"), b.join("/")];
  for (const row of ROWS) if (row.includes(here) && row.includes(there)) return row.indexOf(there) < row.indexOf(here) ? -1 : 1;
  if (a.length !== b.length && (here.startsWith(there) || there.startsWith(here))) return b.length < a.length ? -1 : 1;
  const section = (path: string) => primaryNav.findIndex((entry) => inSection(path, entry.path, lang));
  const [old, next] = [section(from), section(to)];
  return old > -1 && next > -1 && next < old ? -1 : 1;
}
