"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { WORKSPACE_FALLBACK_POLL_MS } from "@/lib/constants/workspace";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export type SyncMode = "realtime" | "fallback" | "offline";

export function useWorkspaceSync(enabled: boolean) {
  const router = useRouter();
  const [syncMode, setSyncMode] = useState<SyncMode>("fallback");
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const stampNow = useCallback(() => {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
    setLastSyncedAt(`${formatted} WIB`);
  }, []);

  const refreshNow = useCallback(() => {
    setIsRefreshing(true);
    router.refresh();
    stampNow();
    window.setTimeout(() => setIsRefreshing(false), 350);
  }, [router, stampNow]);

  useEffect(() => {
    stampNow();
    if (!enabled) return;

    let channelCleanup: (() => void) | undefined;

    try {
      const supabase = createBrowserSupabaseClient();
      const channel = supabase
        .channel("dinarkr-workspace-sync")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "tasks" },
          () => refreshNow()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "task_reviews" },
          () => refreshNow()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notifications" },
          () => refreshNow()
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setSyncMode("realtime");
            stampNow();
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setSyncMode("fallback");
          }
        });

      channelCleanup = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      setSyncMode("fallback");
    }

    const onOnline = () => {
      setSyncMode("fallback");
      refreshNow();
    };
    const onOffline = () => setSyncMode("offline");

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        router.refresh();
        stampNow();
      }
    }, WORKSPACE_FALLBACK_POLL_MS);

    return () => {
      channelCleanup?.();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearInterval(pollInterval);
    };
  }, [enabled, refreshNow, router, stampNow]);

  return {
    syncMode,
    lastSyncedAt,
    isRefreshing,
    refreshNow,
  };
}
