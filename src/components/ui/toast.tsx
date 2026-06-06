import { cn } from "@/lib/utils";

export type ToastItem = {
  id: string;
  title: string;
  message?: string;
  variant?: "success" | "error" | "info";
};

export function ToastStack({ items, onClose }: { items: ToastItem[]; onClose: (id: string) => void }) {
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[360px] flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            "pointer-events-auto rounded-lg border bg-white p-3 shadow-lg",
            item.variant === "success" && "border-emerald-200",
            item.variant === "error" && "border-red-200",
            item.variant === "info" && "border-slate-200"
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold">{item.title}</div>
              {item.message ? <div className="mt-1 text-xs text-slate-600">{item.message}</div> : null}
            </div>
            <button className="text-xs text-slate-500" onClick={() => onClose(item.id)}>
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
