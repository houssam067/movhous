"use client";

import { useId, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { field } from "@/frontend/components/ui/button";
import { Icon } from "@/frontend/components/ui/icons";
import { MorphIcon } from "@/frontend/components/ui/morph-icon";
import { useI18n } from "@/frontend/i18n/provider";

/** Addresses and passwords read left to right in every language. */
const LATIN = ["email", "password"];

interface FieldProps extends Omit<ComponentProps<"input">, "ref" | "id"> {
  label: string;
  hint?: string;
  error?: string | null;
  /** What was typed so far will do. */
  good?: boolean;
  /** From 0 to 1: how much of what is needed is there. Draws a line that fills. */
  progress?: number;
  inputRef?: Ref<HTMLInputElement>;
  end?: ReactNode;
  latin?: boolean;
}

/** A box with its name above, and what to know or what went wrong below. */
export function Field({ label, hint, error, good, progress, inputRef, end, className = "", latin, ...input }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-center justify-between font-semibold">
        {label}
        {good && !error && <Icon name="check" className="scale-in size-5" />}
      </label>
      <div className={`relative ${error ? "nudge" : ""}`}>
        <input ref={inputRef} id={id} dir={latin || LATIN.includes(input.type ?? "") ? "ltr" : undefined} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-note` : undefined} className={`${field} px-4 ${error || good ? "border-snow!" : ""} ${className}`} {...input} />
        {end}
      </div>
      {progress !== undefined && <span aria-hidden="true" className="mt-2 block h-1 overflow-hidden rounded-full bg-snow/15"><span className="field-progress" style={{ scale: `${Math.min(1, progress)} 1` }} data-full={progress >= 1 || undefined} /></span>}
      {(error || hint) && <p id={`${id}-note`} role={error ? "alert" : undefined} className={`mt-2 text-sm ${error ? "font-semibold text-snow" : "text-mute"}`}>{error || hint}</p>}
    </div>
  );
}

export function PasswordField(props: Omit<FieldProps, "type" | "end">) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <Field
      {...props}
      type={shown ? "text" : "password"}
      autoCapitalize="none"
      spellCheck={false}
      latin
      className="pr-14 rtl:pr-4 rtl:pl-14"
      end={
        <button type="button" aria-pressed={shown} aria-label={t.account.showPassword} onClick={() => setShown(!shown)} className="absolute inset-y-0 end-0 rounded-md px-4 text-mute transition-colors hover:text-snow">
          <MorphIcon from="eye" to="hidden" on={shown} />
        </button>
      }
    />
  );
}
