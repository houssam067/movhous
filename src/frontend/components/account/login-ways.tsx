"use client";

import { useState, type ReactNode } from "react";
import { MorphIcon } from "@/frontend/components/ui/morph-icon";
import { useI18n } from "@/frontend/i18n/provider";
import type { LoginWay } from "@/shared/lib/account";

const way = "press relative flex min-h-13 w-full items-center gap-3 rounded-md px-4 font-bold";

/** The marks of the companies, in the shapes and colours that they ask for. */
const GoogleMark = () => (
  <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true" focusable="false">
    <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
    <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
    <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
    <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
  </svg>
);
const AppleMark = () => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.960-1.040-2.040.027-3.910 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.090 1.013 1.454 2.208 3.090 3.792 3.039 1.520-.065 2.090-.987 3.935-.987 1.831 0 2.350.987 3.960.948 1.637-.026 2.676-1.480 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.220-4.857-.026-3.040 2.480-4.494 2.597-4.559-1.429-2.090-3.623-2.324-4.390-2.376-2-.156-3.675 1.090-4.610 1.090zM15.530 3.830c.843-1.012 1.400-2.427 1.245-3.830-1.207.052-2.662.805-3.532 1.818-.780.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
);

function Badge({ children, quiet }: { children: ReactNode; quiet?: boolean }) {
  return <span className={`ms-auto shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${quiet ? "bg-black/10 text-black/70" : "scale-in bg-accent-deep text-white"}`}>{children}</span>;
}

interface Props {
  next: string;
  /** Which of the companies this server has been set up with. Apple needs a paid developer account and a public site first. */
  ready: { google: boolean };
  last: LoginWay | null;
  emailOpen: boolean;
  onEmail: () => void;
}

/** One button for each way in. */
export function LoginWays({ next, ready, last, emailOpen, onEmail }: Props) {
  const { lang, t } = useI18n();
  const [leaving, setLeaving] = useState(false);
  const tag = (name: LoginWay) => (last === name ? <Badge>{t.account.lastUsed}</Badge> : null);
  const white = "bg-white text-[#1f1f1f]";
  return (
    <div role="group" aria-label={t.account.ways} className="grid gap-3">
      {ready.google ? (
        // Not a Link: the address leaves this site, and must not be fetched ahead.
        <a href={`/api/account/google/start?${new URLSearchParams({ lang, next })}`} aria-busy={leaving || undefined} onClick={() => setLeaving(true)} className={`${way} ${white} hover:bg-white/90`}>
          <GoogleMark />{leaving ? t.account.busy : t.account.withGoogle}{tag("google")}
        </a>
      ) : <button type="button" disabled className={`${way} ${white} opacity-55`}><GoogleMark />{t.account.withGoogle}<Badge quiet>{t.account.soon}</Badge></button>}
      <button type="button" disabled className={`${way} ${white} opacity-55`}><AppleMark />{t.account.withApple}<Badge quiet>{t.account.soon}</Badge></button>
      <button type="button" aria-expanded={emailOpen} onClick={onEmail} className={`${way} border border-snow/35 bg-ink text-snow hover:border-snow hover:bg-raise`}>
        <MorphIcon from="mail" to="minus" on={emailOpen} />{t.account.withEmail}{tag("email")}
      </button>
    </div>
  );
}
