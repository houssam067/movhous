import type { IconName } from "@/frontend/components/ui/icons";
import type { Dictionary } from "@/shared/i18n/en";

export interface NavLink {
  path: string;
  label: keyof Dictionary["nav"];
  icon: IconName;
}

export const primaryNav: NavLink[] = [
  { path: "", label: "home", icon: "home" },
  { path: "/movies", label: "movies", icon: "play" },
  { path: "/tv", label: "tv", icon: "play" },
  { path: "/anime", label: "anime", icon: "play" },
  { path: "/calendar", label: "calendar", icon: "calendar" },
  { path: "/discover", label: "discover", icon: "compass" },
  { path: "/my-list", label: "watchlist", icon: "plus" },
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

export const inSection = (pathname: string, path: string, lang: string) => [path, ...(SECTIONS[path] ?? [])].some((own) => isCurrent(pathname, `/${lang}${own}`, lang));
