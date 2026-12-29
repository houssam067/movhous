import type { ReactNode } from "react";
import { parseLook } from "@/shared/lib/look";
import type { AvatarId, ReadyAvatar } from "@/shared/lib/profiles";
import { lookArt } from "./look-art";

const RED = "#d30813";
const NIGHT = "#1b1b1b";
const WINE = "#54080d";
const PAPER = "#f1ece1";

/** Flat drawings on a field of 64 by 64, in the four colours of the house. */
const ART: Record<ReadyAvatar, { ground: string; art: ReactNode }> = {
  curtain: { ground: NIGHT, art: <><path fill={PAPER} d="M8 12h48v4H8z" /><path fill={RED} d="M10 18h20c0 14-5 24-15 34h-5zM54 18H34c0 14 5 24 15 34h5z" /><path fill={WINE} d="M16 18h3c0 13-2 24-6 34h-3c4-10 6-21 6-34zM48 18h-3c0 13 2 24 6 34h3c-4-10-6-21-6-34z" /></> },
  ticket: { ground: RED, art: <g transform="rotate(-12 32 32)"><path fill={PAPER} d="M8 21h48v7a4 4 0 0 0 0 8v7H8v-7a4 4 0 0 0 0-8z" /><path stroke={RED} strokeWidth="2" strokeDasharray="3 3" d="M42 22v20" /><path fill={RED} d="m26 25 2.200 4.700 5.100.6-3.800 3.500 1 5.100-4.500-2.600-4.500 2.600 1-5.100-3.800-3.500 5.100-.6z" /></g> },
  spotlight: { ground: WINE, art: <><path fill={RED} d="M32 21 56 50H20l1-23z" /><ellipse cx="38" cy="50" rx="18" ry="4" fill={PAPER} /><path fill={PAPER} d="m12 14 14-6 8 15-14 7z" /><path fill={PAPER} d="M7 8h3v18H7z" /></> },
  reel: { ground: PAPER, art: <><circle cx="32" cy="31" r="21" fill={NIGHT} /><g fill={PAPER}><circle cx="32" cy="19" r="5" /><circle cx="43.400" cy="27.300" r="5" /><circle cx="39" cy="40.700" r="5" /><circle cx="25" cy="40.700" r="5" /><circle cx="20.600" cy="27.300" r="5" /></g><circle cx="32" cy="31" r="3" fill={RED} /><path fill={NIGHT} d="M32 48h26v4H32z" /></> },
  mask: { ground: RED, art: <><path fill={PAPER} d="M13 14c12 4 26 4 38 0 3 18-3 36-19 40-16-4-22-22-19-40z" /><path fill={NIGHT} d="M19 27c3-3 7-3 10 0-3 3-7 3-10 0zM35 27c3-3 7-3 10 0-3 3-7 3-10 0zM21 37c7 3 15 3 22 0-2 7-6 10-11 10s-9-3-11-10z" /></> },
  popcorn: { ground: NIGHT, art: <><g fill={PAPER}><circle cx="20" cy="22" r="6.500" /><circle cx="30" cy="16" r="7" /><circle cx="42" cy="19" r="7" /><circle cx="34" cy="24" r="7" /><circle cx="46" cy="26" r="5" /></g><path fill={PAPER} d="M14 27h36l-5 28H19z" /><path fill={RED} d="M14 27h7.200l2 28H19zM28.400 27h7.200l-1 28h-5.200zM42.800 27H50l-5 28h-4.200z" /></> },
  clapper: { ground: PAPER, art: <><path fill={NIGHT} d="M10 28h44v24H10z" /><path fill={NIGHT} d="m9 19 42-9 2 8-42 9z" /><path fill={PAPER} d="m16 17.500 6-1.300 3.500 6.700-6 1.300zM29 14.700l6-1.300 3.500 6.700-6 1.300zM42 11.900l6-1.300 3.500 6.700-6 1.300z" /><path fill={RED} d="m28 34 11 6-11 6z" /></> },
  star: { ground: WINE, art: <><path fill={PAPER} d="m32 9 6.500 14.200 15.500 1.800-11.500 10.600 3 15.400L32 43.300 18.500 51l3-15.400L10 25l15.500-1.800z" /><path fill={RED} d="m32 21 3.200 6.900 7.500.9-5.600 5.100 1.500 7.500-6.600-3.800-6.600 3.800 1.500-7.500-5.600-5.100 7.500-.9z" /></> },
};

/** One of the house's own avatars, or one that someone put together. The name beside it says whose it is, so the drawing itself stays silent. */
export function Avatar({ id, className = "" }: { id: AvatarId; className?: string }) {
  const look = parseLook(id);
  const { ground, art } = look ? lookArt(look) : ART[id as ReadyAvatar];
  return (
    <span aria-hidden="true" className={`flex items-center justify-center overflow-hidden ${className}`} style={{ background: ground }}>
      <svg viewBox="0 0 64 64" fill="none" preserveAspectRatio={look ? "xMidYMax slice" : undefined} className={look ? "size-full" : "w-full"}>{art}</svg>
    </span>
  );
}
