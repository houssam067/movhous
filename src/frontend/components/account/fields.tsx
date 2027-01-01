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
  inputRef?: Ref<HTMLInputElement>;
  end?: ReactNode;
  /** What was typed can be used. */
  good?: boolean;
  latin?: boolean;
}

/** A box with its name above, and what to know or what went wrong below. */
export function Field({ label, hint, error, inputRef, end, className = "", latin, good, ...input }: FieldProps) {
  const id = useId();
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label htmlFor={id} className="font-semibold">{label}</label>
        {good && !error && <Icon name="check" className="scale-in size-5" />}
      </div>
      <div className={`relative ${error ? "nudge" : ""}`}>
        <input ref={inputRef} id={id} dir={latin || LATIN.includes(input.type ?? "") ? "ltr" : undefined} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-note` : undefined} className={`${field} px-4 ${error ? "border-snow!" : ""} ${className}`} {...input} />
        {end}
      </div>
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
        <button type="button" aria-pressed={shown} aria-label={t.account.showPassword} onClick={() => setShown(!shown)} className="absolute end-0 inset-y-0 rounded-md px-4 text-mute transition-colors hover:text-snow">
          <MorphIcon from="eye" to="hidden" on={shown} />
        </button>
      }
    />
  );
}
