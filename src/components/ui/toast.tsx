"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "./core";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  /** Shows the translated message of a failed request. */
  failure: (error: unknown) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const icons = { success: CheckCircle2, error: AlertTriangle, info: Info };
const tones = { success: "text-success", error: "text-danger", info: "text-info" };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t, errorText } = useI18n();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const region = useRef<HTMLDivElement>(null);

  const dismiss = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++;
      setItems((current) => [...current.slice(-3), { id, tone, message }]);
      // Errors stay longer: they usually need reading twice.
      setTimeout(() => dismiss(id), tone === "error" ? 8000 : 4500);
    },
    [dismiss],
  );

  // The region is a manual popover so it sits in the top layer; re-showing it lifts it above any
  // dialog that opened in the meantime.
  useEffect(() => {
    const element = region.current;
    if (!element?.showPopover) return;
    if (element.matches(":popover-open")) element.hidePopover();
    if (items.length > 0) element.showPopover();
  }, [items]);

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
      failure: (error) => push("error", errorText(error)),
    }),
    [push, errorText],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        ref={region}
        popover="manual"
        aria-live="polite"
        className="no-print fixed inset-auto bottom-4 end-4 start-4 m-0 flex flex-col items-end gap-2 bg-transparent p-0 sm:start-auto"
      >
        {items.map((item) => {
          const Icon = icons[item.tone];
          return (
            <div
              key={item.id}
              role={item.tone === "error" ? "alert" : "status"}
              className="flex w-full animate-rise items-start gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-fg shadow-card sm:w-96"
            >
              <Icon className={cn("mt-0.5 size-4 shrink-0", tones[item.tone])} aria-hidden />
              <p className="min-w-0 flex-1 break-words">{item.message}</p>
              <button type="button" aria-label={t("common.close")} onClick={() => dismiss(item.id)} className="shrink-0 text-muted hover:text-fg">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
