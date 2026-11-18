"use client";

import { useEffect } from "react";
import { recordView } from "@/actions/engagement";

/** Registra uma visualização por visita à página (sem bloquear a renderização). */
export function ViewTracker({ propertyId }: { propertyId: string }) {
  useEffect(() => {
    const key = `ne_view_${propertyId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // sessionStorage indisponível: conta mesmo assim
    }
    recordView(propertyId).catch(() => {});
  }, [propertyId]);
  return null;
}
