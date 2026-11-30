"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "./ui";
import { useI18n } from "@/i18n/client";

type Props = {
  action: () => Promise<unknown>;
  children: React.ReactNode;
  confirm?: string;
  variant?: "primary" | "accent" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
};

/**
 * Botão que chama uma Server Action já vinculada (action.bind(null, id)).
 * A ação pode lançar um erro ou devolver { error: "mensagem" } (a forma que sobrevive ao build de produção).
 */
export function ActionButton({ action, children, confirm, variant = "outline", size = "sm", className }: Props) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pending}
        className={buttonClass(variant, size, className)}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            try {
              const result = await action();
              if (result && typeof result === "object" && "error" in result && typeof result.error === "string" && result.error) {
                setError(result.error);
              }
            } catch (e) {
              setError(e instanceof Error ? e.message : t.common.error);
            }
          });
        }}
      >
        {pending ? t.common.wait : children}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
