"use client";

import { useEffect, useState } from "react";
import { button, compactAction } from "@/frontend/components/ui/button";
import { MorphIcon } from "@/frontend/components/ui/morph-icon";
import { useI18n } from "@/frontend/i18n/provider";
import { showToast } from "@/frontend/lib/toast";

/** Opens the device's share sheet, or copies the link where there is none. */
export function ShareButton({ title, compact }: { title: string; compact?: boolean }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        return await navigator.share({ title, url });
      } catch (error) {
        // Closing the share sheet is not a failure.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.toast.linkCopied);
      setCopied(true);
    } catch {
      showToast(t.toast.copyFailed);
    }
  };
  return (
    <button type="button" className={button("outline", compact ? compactAction : "")} onClick={share}>
      <MorphIcon from="share" to="check" on={copied} />
      <span className="label">{t.actions.share}</span>
    </button>
  );
}
