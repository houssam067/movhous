import type { IconName } from "@/frontend/components/ui/icons";
import type { Dictionary } from "@/shared/i18n/en";

export interface NavLink {
  path: string;
  label: keyof Dictionary["nav"];
  icon: IconName;
}

/** `menuIcon` stands beside the page that is open in the menu of wide screens. */
export const primaryNav: (NavLink & { menuIcon: IconName })[] = [
  { path: "", label: "home", icon: "home", menuIcon: "home" },
  { path: "/movies", label: "movies", icon: "play", menuIcon: "film" },
  { path: "/tv", label: "tv", icon: "play", menuIcon: "tv" },
  { path: "/anime", label: "anime", icon: "play", menuIcon: "star" },
  { path: "/calendar", label: "calendar", icon: "calendar", menuIcon: "calendar" },
  { path: "/discover", label: "discover", icon: "compass", menuIcon: "compass" },
  { path: "/my-list", label: "watchlist", icon: "plus", menuIcon: "bookmark" },
];

/** The profile menu: a person's own lists and the site's extras. */
export const personalNav: NavLink[] = [
  { path: "/my-list", label: "watchlist", icon: "plus" },
  { path: "/favorites", label: "favorites", icon: "heart" },
  { path: "/history", label: "history", icon: "history" },
  { path: "/for-you", label: "forYou", icon: "star" },
  { path: "/pick", label: "pick", icon: "dice" },
  { path: "/gems", label: "gems", icon: "gem" },
  { path: "/about", label: "about", icon: "info" },
];

/** The bar at the bottom of phones, within reach of the thumb. */
export const bottomNav: NavLink[] = [
  { path: "", label: "home", icon: "home" },
  { path: "/anime", label: "anime", icon: "play" },
  { path: "/discover", label: "discover", icon: "compass" },
  { path: "/my-list", label: "watchlist", icon: "plus" },
];

export const isCurrent = (pathname: string, href: string, lang: string) =>
  href === `/${lang}` ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

/** Pages without a menu link of their own light up the one they belong to. */
const SECTIONS: Record<string, readonly string[]> = {
  "/movies": ["/movie"],
  "/discover": ["/moods", "/pick", "/gems"],
  "/my-list": ["/favorites", "/history", "/for-you"],
};

/** Logging in and making an account have the logo in their own panel, and no menu. */
export const isEntry = (pathname: string, lang: string) => pathname === `/${lang}/login` || pathname === `/${lang}/signup`;

export const inSection = (pathname: string, path: string, lang: string) => [path, ...(SECTIONS[path] ?? [])].some((own) => isCurrent(pathname, `/${lang}${own}`, lang));
