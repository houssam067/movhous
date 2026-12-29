"use client";

import * as m from "motion/react-m";
import { AnimatePresence } from "motion/react";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useI18n } from "@/frontend/i18n/provider";
import { slide, TIME } from "@/frontend/lib/motion";
import { dismissToast, toastStore, type Toast } from "@/frontend/lib/toast";
import { Icon } from "./icons";
import { iconButton } from "./button";

/** Toasts with an action stay longer, so there is time to reach it. */
const STAY_MS = { plain: 4000, action: 8000 };

/** An arrow with the time that is left around it. */
function UndoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ "--left": `${STAY_MS.action}ms` } as CSSProperties}>
      <circle cx="12" cy="12" r="10.500" className="opacity-25" />
      <circle cx="12" cy="12" r="10.500" pathLength={1} className="undo-ring" />
      <path className="undo-arrow" strokeWidth={1.800} d="M9.800 7.500 7 10.200l2.800 2.700M7 10.200h6.200a2.900 2.900 0 0 1 0 5.800H9.800" />
    </svg>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const { t } = useI18n();
  const [undone, setUndone] = useState(false);
  useEffect(() => {
    // After undoing, the arrow has just the time to turn back.
    const timer = setTimeout(() => dismissToast(toast.id), undone ? TIME.window : toast.action ? STAY_MS.action : STAY_MS.plain);
    return () => clearTimeout(timer);
  }, [toast, undone]);

  return (
    <m.div {...slide(24, TIME.card)} className="pointer-events-auto flex items-center gap-2 rounded-lg bg-snow py-1 ps-5 pe-1 font-medium text-ink shadow-2xl">
      <span>{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          data-undone={undone || undefined}
          className="press inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-bold text-accent-deep underline underline-offset-4"
          onClick={() => {
            if (undone) return;
            toast.action?.run();
            setUndone(true);
          }}
        >
          <UndoIcon />
          {toast.action.label}
        </button>
      )}
      <button type="button" className={`${iconButton} text-ink! hover:bg-ink/10!`} aria-label={t.common.close} onClick={() => dismissToast(toast.id)}>
        <Icon name="close" />
      </button>
    </m.div>
  );
}

export function Toaster() {
  const { t } = useI18n();
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.getServer);
  return (
    <div role="region" aria-label={t.toast.region} aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-5 max-md:bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2">
      <AnimatePresence>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </AnimatePresence>
    </div>
  );
}
