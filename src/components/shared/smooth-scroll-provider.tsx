"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/**
 * Global smooth-scrolling wrapper powered by Lenis 1.3+.
 * - Respects OS `prefers-reduced-motion: reduce`.
 * - Preserves native touch scrolling on mobile (`syncTouch: false`) and native
 *   overflow scrolling inside `<dialog>` modals, tables, and nested scrollers.
 * - Stops residual wheel inertia cleanly on Next.js App Router transitions.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const previousPathRef = useRef<string>(pathname);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let instance: Lenis | null = null;

    function mountLenis() {
      if (media.matches || instance) return;
      instance = new Lenis({
        autoRaf: true,
        lerp: 0.115,
        smoothWheel: true,
        syncTouch: false,
        wheelMultiplier: 1,
        allowNestedScroll: true,
        stopInertiaOnNavigate: true,
        respectReducedMotion: true,
        anchors: true,
        prevent: (node) =>
          node.tagName === "DIALOG" ||
          Boolean(node.closest("dialog, [data-lenis-prevent]")),
      });
      lenisRef.current = instance;
    }

    function teardownLenis() {
      if (!instance) return;
      instance.destroy();
      instance = null;
      lenisRef.current = null;
    }

    function handleMotionChange(event: MediaQueryListEvent) {
      if (event.matches) {
        teardownLenis();
      } else {
        mountLenis();
      }
    }

    mountLenis();
    media.addEventListener("change", handleMotionChange);

    return () => {
      media.removeEventListener("change", handleMotionChange);
      teardownLenis();
    };
  }, []);

  useEffect(() => {
    if (previousPathRef.current !== pathname) {
      previousPathRef.current = pathname;
      lenisRef.current?.scrollTo(0, { immediate: true });
    }
  }, [pathname]);

  return <>{children}</>;
}
