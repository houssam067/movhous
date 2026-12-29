import type { ReactNode } from "react";
import type { Look } from "@/shared/lib/look";

const DARK = "#1b1513";
const PAPER = "#f1ece1";
const RED = "#d30813";

/** The colours behind each number. The names are in the dictionaries, in the same order. */
export const SKIN = [["#f7dac6", "#e3b99e"], ["#edbd97", "#d29d75"], ["#d69e70", "#b98054"], ["#ab7242", "#8c5a31"], ["#7c4b2a", "#61381d"], ["#50301e", "#3a2114"]] as const;
export const HAIR = ["#2a201d", "#5a3825", "#8a4a28", "#dcb263", "#cf6a2a", "#b9bcc0", "#c2121c"];
export const SHIRT = ["#d30813", "#f1ece1", "#262629", "#2f6fb0", "#2f7d55", "#dba32c"];
export const GROUND = ["#d30813", "#34343c", "#54080d", "#f1ece1", "#23507f", "#22634a", "#c8942a", "#533079"];

/** What lies behind the head, and what lies on it. */
const HAIR_ART: ((c: string) => { back?: ReactNode; front?: ReactNode })[] = [
  () => ({}),
  (c) => ({ front: <path fill={c} d="M18.500 28c-1.500-13 5-18.500 14-18.500S47 15 45.500 28c-1-5-2.500-7.500-4.500-9-5 1.500-13 1.500-18 0-2 1.500-3.500 4-4.500 9z" /> }),
  (c) => ({ front: <path fill={c} d="M18.300 29C16.500 14 23 8.500 33 8.500c9.500 0 14.500 7 12.700 20.500-1-5-2.200-8-4.200-10-6 1-12-.5-15.500-4.500-1.500 5-5.500 8-7.700 14.500z" /> }),
  (c) => ({
    back: <g fill={c}><circle cx="18.500" cy="26" r="6.500" /><circle cx="45.500" cy="26" r="6.500" /></g>,
    front: <g fill={c}><circle cx="21" cy="18.500" r="6" /><circle cx="27" cy="13.500" r="6" /><circle cx="35" cy="12.500" r="6.200" /><circle cx="42" cy="17" r="6" /></g>,
  }),
  (c) => ({ back: <path fill={c} d="M16 27C15 13 22 7.500 32 7.500S49 13 48 27c0 8 1.500 15 3 21H13c1.500-6 3-13 3-21z" />, front: <path fill={c} d="M18.500 29c-1-12 4-19 13.500-19s14.500 7 13.500 19c-1.500-6-5-10-13.500-14-8.500 4-12 8-13.500 14z" /> }),
  (c) => ({ back: <path fill={c} d="M15.500 40C14 16 19 8 32 8s18 8 16.500 32c-4 1.500-8 1-10-1h-13c-2 2-6 2.500-10 1z" />, front: <path fill={c} d="M18.500 26.500C18 14 23 10 32 10s14 4 13.500 16.500c-8-2.500-19-2.500-27 0z" /> }),
  (c) => ({ back: <circle cx="32" cy="7.500" r="6" fill={c} />, front: <path fill={c} d="M18.500 27.500c-1.200-11.500 5-17 13.500-17s14.700 5.500 13.500 17c-2.500-6.500-7-9.500-13.500-9.500s-11 3-13.500 9.500z" /> }),
  (c) => ({ front: <path fill={c} d="m18.500 28-3-9 5.500 1.500-1.500-9 7 5L30 6l5 9.500 7.500-6-.5 9 6.500-.5-3 10c-1.500-5-3-7.500-5-9-5 1.300-12 1.300-17 0-2 1.500-3.700 4-5 9z" /> }),
  (c) => ({ back: <path fill={c} d="M14.500 32C13.500 14 20 7 32 7s18.500 7 17.500 25c-.5 8 1 12 4 16H10.500c3-4 4.500-8 4-16z" />, front: <path fill={c} fillRule="evenodd" d="M15.500 30C15 14 21 7.500 32 7.500S49 14 48.500 30c-.3 12-6 23-16.500 23S15.800 42 15.500 30zM21 29c0 9 4.500 15.500 11 15.500S43 38 43 29s-4-13.500-11-13.500S21 20 21 29z" /> }),
];

const eyebrow = "M23.500 24.300c1.700-1.300 4-1.300 5.700-.3M34.800 24c1.700-1 4-1 5.700.3";
const dots = <g fill={DARK}><circle cx="26.500" cy="29" r="1.700" /><circle cx="37.500" cy="29" r="1.700" /></g>;
const line = { stroke: DARK, strokeWidth: 1.700, strokeLinecap: "round", fill: "none" } as const;
const EYES = [
  dots,
  <g key="1"><circle cx="26.500" cy="29" r="3.300" fill="#fff" /><circle cx="37.500" cy="29" r="3.300" fill="#fff" /><circle cx="26.800" cy="29.200" r="1.700" fill={DARK} /><circle cx="37.200" cy="29.200" r="1.700" fill={DARK} /></g>,
  <path key="2" {...line} d="M23.800 30c1.200-2.300 4.200-2.300 5.400 0M34.800 30c1.200-2.300 4.200-2.300 5.400 0" />,
  <g key="3"><circle cx="26.500" cy="29" r="1.700" fill={DARK} /><path {...line} d="M34.800 29.500c1.600-1.200 3.800-1.200 5.400 0" /></g>,
  <g key="4"><path fill="#fff" d="M23.500 28.500h6a3 3 0 0 1-6 0zM34.500 28.500h6a3 3 0 0 1-6 0z" /><path {...line} strokeWidth={1.500} d="M23.200 28.500h6.600M34.200 28.500h6.600" /><path fill={DARK} d="M25.200 28.500h2.600a1.300 1.300 0 0 1-2.600 0zM36.200 28.500h2.600a1.300 1.300 0 0 1-2.600 0z" /></g>,
  <g key="5">{dots}<path {...line} strokeWidth={1.200} d="M23.300 28.800c.8-2 4-3 5.700-1M23.300 28.800l-1.500-1.300M24.600 27.200l-1-1.500M40.700 28.800c-.8-2-4-3-5.700-1M40.700 28.800l1.500-1.300M39.400 27.200l1-1.500" /></g>,
];
const MOUTHS = [
  <path key="0" {...line} d="M27.500 36.500c2.300 2.600 6.700 2.600 9 0" />,
  <path key="1" fill="#fff" stroke={DARK} strokeWidth="1.200" strokeLinejoin="round" d="M26.500 35.500h11c-.5 3.800-2.700 5.300-5.500 5.300s-5-1.500-5.500-5.300z" />,
  <path key="2" {...line} d="M28.500 37.500h7" />,
  <ellipse key="3" cx="32" cy="38" rx="2" ry="2.500" fill={DARK} />,
  <path key="4" {...line} d="M28.500 38c3 .8 5.800-.2 7.500-2.300" />,
  <g key="5"><path fill={DARK} d="M26 35.300h12c-.3 4.700-2.800 6.700-6 6.700s-5.700-2-6-6.700z" /><path fill={RED} d="M28.600 40.300c1.500-1.700 5.300-1.700 6.800 0-1.800 2.200-5 2.200-6.800 0z" /></g>,
];
const BEARDS: ((c: string) => ReactNode)[] = [
  () => null,
  (c) => <path fill={c} d="M32 33.700c2-1.500 5.500-.7 7 2-2.500.6-5 .3-7-.6-2 .9-4.500 1.200-7 .6 1.500-2.700 5-3.500 7-2z" />,
  (c) => <path fill={c} d="M28.500 40.800c2 1.300 5 1.300 7 0 .3 3-1.200 5.200-3.500 5.200s-3.800-2.200-3.500-5.200z" />,
  (c) => <path fill={c} fillRule="evenodd" d="M19.200 29.500c1.300 4.300 3.800 5.500 6.800 4.500 4-1.300 8-1.300 12 0 3 1 5.500-.2 6.800-4.500.8 10-4 18.500-12.800 18.500s-13.600-8.500-12.800-18.500zM25.500 35.200c-.3 4.500 2.500 7.300 6.500 7.300s6.800-2.800 6.500-7.300c-4-1.300-9-1.300-13 0z" />,
];
const frame = { fill: "none", stroke: DARK, strokeWidth: 1.500 } as const;
const EXTRAS: ReactNode[] = [
  null,
  <g key="1" {...frame}><circle cx="26" cy="29" r="4.800" /><circle cx="38" cy="29" r="4.800" /><path d="M30.800 28.500c.8-.7 1.600-.7 2.400 0M21.200 28l-2.700-1M42.800 28l2.700-1" /></g>,
  <g key="2"><path fill={PAPER} d="M18 24h28v3l-1.500.7-.8 5.300a2 2 0 0 1-2 1.700h-6.200a2 2 0 0 1-1.900-1.400L32.500 30h-1l-1.100 3.300a2 2 0 0 1-1.900 1.400h-6.200a2 2 0 0 1-2-1.700l-.8-5.300L18 27z" /><path fill="#e0121d" d="M21.800 26.500h8l-1.800 6h-5.300z" /><path fill="#1d9bd1" d="M34.200 26.500h8l-.9 6H36z" /></g>,
  <g key="3" fill={DARK}><path d="M20.500 25.500h10.300c.2 5-1.300 8-5 8s-5.300-3-5.300-8zM33.200 25.500h10.300c0 5-1.600 8-5.300 8s-5.200-3-5-8z" /><path d="M18.300 25h27.400v1.700H18.300z" /></g>,
  <g key="4"><path fill="none" stroke={PAPER} strokeWidth="3" d="M17.500 28C16 13 22 6 32 6s16 7 14.500 22" /><rect x="14" y="25" width="6.500" height="11" rx="3" fill={RED} /><rect x="43.500" y="25" width="6.500" height="11" rx="3" fill={RED} /></g>,
  <g key="5"><path fill="#8f0a11" d="M15 17.500C14 9 23 4.500 34 6c10 1.300 17 6 15 10.500-1 2-4.500 2-8 1.500-8-1.300-16-1-22 1-2.500.8-3.800.5-4-1.500z" /><path stroke="#8f0a11" strokeWidth="2" strokeLinecap="round" d="m33.500 6 .8-3" /></g>,
  <g key="6"><path fill={RED} stroke={PAPER} strokeWidth="1" strokeLinejoin="round" d="m32 53.500-7.500-4v8.500zM32 53.500l7.500-4v8.500z" /><circle cx="32" cy="53.500" r="2" fill={PAPER} /></g>,
];

/** The drawing of a look on a field of 64 by 64. Only its lower edge may be cut off by a frame. */
export function lookArt(look: Look): { ground: string; art: ReactNode } {
  const [skin, shade] = SKIN[look.skin];
  const color = HAIR[look.hairColor];
  const { back, front } = HAIR_ART[look.hair](color);
  const covered = look.hair === 8;
  return {
    ground: GROUND[look.ground],
    art: (
      <>
        {back}
        <path fill={SHIRT[look.shirt]} d="M7 66c0-11 9-16 25-16s25 5 25 16z" />
        {!covered && <path fill={shade} d="M26.500 40h11v9.500c0 5-11 5-11 0z" />}
        {!covered && <g fill={shade}><circle cx="19" cy="30" r="3" /><circle cx="45" cy="30" r="3" /></g>}
        <path fill={skin} d="M19 27c0-10 5-16 13-16s13 6 13 16c0 11-5.500 19-13 19s-13-8-13-19z" />
        <path fill="none" stroke={shade} strokeWidth="1.500" strokeLinecap="round" d="M32 30.500c.8 1.500 1 2.300-.3 2.900" />
        {BEARDS[look.beard](color)}
        <g>{MOUTHS[look.mouth]}</g>
        <g>{EYES[look.eyes]}</g>
        <path fill="none" stroke={look.hairColor === 0 || covered ? DARK : color} strokeWidth="1.400" strokeLinecap="round" d={eyebrow} />
        {front}
        <g>{EXTRAS[look.extra]}</g>
      </>
    ),
  };
}
