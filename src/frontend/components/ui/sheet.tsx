"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSheetDrag } from "@/frontend/hooks/use-sheet-drag";
import { useI18n } from "@/frontend/i18n/provider";
import { prefersReducedMotion, TIME } from "@/frontend/lib/motion";
import { iconButton } from "./button";
import { Icon } from "./icons";

/** The short bar at the top of a sheet that says it can be pulled. Only on phones. */
export const SheetGrip = ({ className = "" }: { className?: string }) => (
  <span aria-hidden="true" className={`mx-auto block h-1 w-10 shrink-0 rounded-full bg-snow/30 md:hidden ${className}`} />
);

interface Props {
  title: string;
  /** Called when it has left the screen. */
  onClose: () => void;
  /** The width on larger screens, where it is a window in the middle. */
  className?: string;
  children: ReactNode;
}

/**
 * A window over the page. On phones it stands on the bottom edge and closes when it is pulled down. It is a modal
 * <dialog>, so Escape and, in Chrome on Android, the Back button close it too.
 */
export function Sheet({ title, onClose, className = "md:max-w-lg", children }: Props) {
  const { t } = useI18n();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => {
    const el = dialog.current;
    // From where a finger left it, the style sheet takes it the rest of the way.
    if (el) el.style.translate = "";
    el?.close();
  };
  useSheetDrag(dialog, dialog, close);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  // At the end of the page, so nothing around the button that opened it styles or clips it.
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onClose={() => setTimeout(onClose, prefersReducedMotion() ? 0 : TIME.card)}
      onClick={(event) => event.target === event.currentTarget && close()}
      className={`sheet lights-up flex-col border-line bg-pit shadow-2xl open:flex ${className}`}
    >
      <SheetGrip className="mt-2" />
      <div className="flex items-center justify-between gap-4 py-2 ps-5 pe-3 sm:ps-8 sm:pe-6 md:pt-5">
        <h2 id={id} className="type-title text-xl md:text-3xl">{title}</h2>
        <button type="button" className={iconButton} data-turn aria-label={t.common.close} onClick={close}><Icon name="close" className="size-6" /></button>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-6 pt-2 sm:px-8 sm:pb-8">{children}</div>
    </dialog>,
    document.body,
  );
}
