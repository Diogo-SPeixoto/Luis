"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "./ui";

type Props = {
  action: () => Promise<unknown>;
  children: React.ReactNode;
  confirm?: string;
  variant?: "primary" | "accent" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
};

/** Botão que chama uma Server Action já vinculada (action.bind(null, id)). */
export function ActionButton({ action, children, confirm, variant = "outline", size = "sm", className }: Props) {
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
              await action();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Algo deu errado");
            }
          });
        }}
      >
        {pending ? "Aguarde…" : children}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
