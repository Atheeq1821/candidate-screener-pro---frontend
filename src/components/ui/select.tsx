import * as React from "react";
import { cn } from "@/lib/utils";

type Option = { label: string; value: string };

type Props = {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export function Select({ options, value, onChange, placeholder = "Select", className }: Props) {
  return (
    <select
      className={cn(
        "h-11 w-full rounded-xl border border-slate-300 px-3 text-sm bg-white text-slate-900",
        "dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100",
        className
      )}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
