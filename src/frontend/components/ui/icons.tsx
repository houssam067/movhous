import type { SVGProps } from "react";

const paths = {
  bell: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4" />,
  search: <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm5-1.5L20.5 20.5" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />,
  bookmark: <path d="M6.5 4h11v16L12 16l-5.5 4z" />,
  play: <path d="M8 5.2v13.6L19 12z" fill="currentColor" />,
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth={3} />,
  left: <path d="m14.5 5-7 7 7 7" />,
  right: <path d="m9.5 5 7 7-7 7" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  share: <path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6" />,
  history: <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 4v4h4M12 8v4.5l3 1.8" />,
  expand: <path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" />,
  external: <path d="M13 5h6v6M19 5l-9 9M17 14v5H5V7h5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 7.8v.2" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.8-3.8 3.7-5.8 7.5-5.8s6.7 2 7.5 5.8" /></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  home: <path d="M4 11.5 12 4.5l8 7V20h-5.5v-5h-5v5H4z" />,
  compass: <><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  dice: <><rect x="4.5" y="4.5" width="15" height="15" rx="3" /><path d="M9 9v.01M15 15v.01M12 12v.01" strokeWidth={3} /></>,
  gem: <path d="M7.5 5h9l4 5-8.5 9.5L3.5 10zM3.5 10h17M9 10l3 9.5 3-9.5" />,
  down: <path d="m6 9.5 6 6 6-6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  muted: <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" />,
  volume: <path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5zM15.500 9a4.2 4.2 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11" />,
  subtitles: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M7 11h4M14 11h3M7 15h2M12 15h5" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  rewind: <path d="M12 5a7.500 7.500 0 1 1-7.200 5.400M12 5 8.500 2M12 5 8.500 8" />,
  forward: <path d="M12 5a7.500 7.500 0 1 0 7.200 5.400M12 5l3.500-3M12 5l3.500 3" />,
  nextItem: <><path d="M6 5.500v13l9-6.500z" fill="currentColor" /><path d="M18.500 5.500v13" /></>,
  previousItem: <><path d="M18 5.500v13L9 12z" fill="currentColor" /><path d="M5.500 5.500v13" /></>,
  shrink: <path d="M9 4.500V9H4.500M19.500 9H15V4.500M15 19.500V15h4.500M4.500 15H9v4.500" />,
  film: <><rect x="3.500" y="5" width="17" height="14" rx="2" /><path d="M8 5v14M16 5v14M3.500 12h17M3.500 8.500H8M3.500 15.500H8M16 8.500h4.500M16 15.500h4.500" /></>,
  hidden: <path d="M4 4l16 16M9.900 5.700A9.500 9.500 0 0 1 12 5.500c5 0 8 4 9 6.500a12 12 0 0 1-2.700 3.700M6.300 7.500A12.500 12.500 0 0 0 3 12c1 2.500 4 6.500 9 6.500a9 9 0 0 0 4-.9M10 10.200a2.800 2.800 0 0 0 3.900 3.900" />,
  eye: <><path d="M3 12c1-2.500 4-6.500 9-6.500s8 4 9 6.500c-1 2.500-4 6.500-9 6.500s-8-4-9-6.500z" /><circle cx="12" cy="12" r="2.800" /></>,
  mail: <><rect x="3.500" y="5.500" width="17" height="13" rx="2" /><path d="m4 7.500 8 6 8-6" /></>,
  minus: <path d="M5 12h14" />,
  undo: <path d="M8.500 5 4.500 9l4 4M4.500 9h9a5 5 0 0 1 0 10H9" />,
  cards: <><rect x="4" y="6.500" width="10" height="14" rx="2" /><path d="M9 3.500h9a2 2 0 0 1 2 2v11" /></>,
  quality: <><rect x="3" y="5.500" width="18" height="13" rx="3" /><path d="m10.500 9.500 4 2.500-4 2.500z" fill="currentColor" /></>,
  tv: <><rect x="3.500" y="7.500" width="17" height="12" rx="2" /><path d="m8 3.500 4 4 4-4" /></>,
  star: <path d="m12 4 2.4 5.2 5.6.7-4.1 3.9 1 5.7-4.9-2.8-4.9 2.8 1-5.7L4 9.9l5.6-.7z" fill="currentColor" />,
};

/** They point along the line of reading, so right-to-left pages turn them round (motion.css). The player keeps them. */
const POINTS: readonly string[] = ["left", "right", "nextItem", "previousItem"];

export type IconName = keyof typeof paths;

export function Icon({ name, filled, className = "size-5", ...rest }: { name: IconName; filled?: boolean } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} shrink-0${POINTS.includes(name) ? " points" : ""}`}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
