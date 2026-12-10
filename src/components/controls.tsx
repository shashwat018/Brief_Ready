"use client";

import { useId } from "react";

interface Segments<T extends string> { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }

/** One choice from a few, as native radio buttons. */
export function Segmented<T extends string>({ label, value, options, onChange }: Segments<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex w-fit max-w-full flex-wrap rounded-[0.65rem] border border-line">
        {(Object.keys(options) as T[]).map((o) => (
          <label key={o} className="cursor-pointer whitespace-nowrap rounded-[0.6rem] px-3 py-2.5 text-olive transition-colors hover:text-forest has-checked:bg-haze has-checked:text-forest has-focus-visible:outline-2 has-focus-visible:outline-sea">
            <input type="radio" name={name} className="sr-only" checked={value === o} onChange={() => onChange(o)} />{options[o]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Check({ checked, onChange, label, className = "" }: { checked: boolean; onChange: (on: boolean) => void; label: string; className?: string }) {
  return (
    <label className={`flex w-fit cursor-pointer gap-3 ${className}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-sea" />
      {label}
    </label>
  );
}
