import * as React from "react";
import { cn } from "@/lib/utils";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost";
};

export function Button({ className, variant = "default", ...props }: Props) {
  return (
    <button
      className={cn(
        "h-10 rounded-xl px-4 text-sm font-medium transition-all duration-200",
        variant === "default" &&
          "bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-500 dark:text-white dark:hover:bg-blue-400 shadow-sm",
        variant === "outline" &&
          "border border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800",
        variant === "ghost" && "bg-transparent hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800",
        className
      )}
      {...props}
    />
  );
}
