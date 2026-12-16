"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

/**
 * Llama a `onDismiss` cuando el usuario hace clic (o toca) fuera del elemento
 * referenciado o pulsa Escape. Solo escucha mientras `isActive` es true.
 */
export function useDismissOnOutsideClick(
  containerRef: RefObject<HTMLElement | null>,
  isActive: boolean,
  onDismiss: () => void,
): void {
  useEffect(() => {
    if (!isActive) {
      return;
    }
    const handlePointerDown = (event: PointerEvent): void => {
      const container: HTMLElement | null = containerRef.current;
      if (container && event.target instanceof Node && !container.contains(event.target)) {
        onDismiss();
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onDismiss();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [containerRef, isActive, onDismiss]);
}
