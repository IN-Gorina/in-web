"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** How often an open, visible panel checks for changes made from the app. */
const POLL_MS = 10_000;

/*
 * Keeps the panel current without reloading by hand: every few seconds (and when the tab comes
 * back into view) it asks /api/cambios for the database's fingerprint, and when it moved it
 * re-fetches the page's server data (router.refresh: no full reload, open modals and typed
 * text stay). A hidden tab doesn't poll.
 */
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    let last: string | null = null;
    let busy = false;

    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const response = await fetch("/api/cambios", { cache: "no-store" });
        if (!response.ok) return;
        const { fingerprint } = (await response.json()) as { fingerprint: string };
        if (last !== null && fingerprint !== last) router.refresh();
        last = fingerprint;
      } catch {
        // Offline for a moment: the next tick tries again.
      } finally {
        busy = false;
      }
    };

    void check();
    const timer = setInterval(check, POLL_MS);
    const onVisible = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [router]);

  return null;
}
