"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WORKSPACE_FALLBACK_POLL_MS } from "@/lib/constants/workspace";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export type SyncMode = "realtime" | "fallback" | "offline";

const REALTIME_DEBOUNCE_MS = 400;

export function useWorkspaceSync(enabled: boolean) {
  const router = useRouter();
  const [syncMode, setSyncMode] = useState<SyncMode>("fallback");
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const syncModeRef = useRef<SyncMode>("fallback");
  const debounceTimerRef = useRef<number | null>(null);

  const updateSyncMode = useCallback((next: SyncMode) => {
    syncModeRef.current = next;
    setSyncMode(next);
  }, []);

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

  // Collapse bursts of multi-table RPC events (tasks + task_reviews + notifications)
  // into a single debounced router.refresh() call.
  const scheduleRealtimeRefresh = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      if (document.visibilityState === "visible") {
        refreshNow();
      }
    }, REALTIME_DEBOUNCE_MS);
  }, [refreshNow]);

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
          scheduleRealtimeRefresh
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "task_reviews" },
          scheduleRealtimeRefresh
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notifications" },
          scheduleRealtimeRefresh
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "task_comments" },
          scheduleRealtimeRefresh
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "workspace_assets" },
          scheduleRealtimeRefresh
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            updateSyncMode("realtime");
            stampNow();
          } else if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            updateSyncMode("fallback");
          }
        });

      channelCleanup = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      updateSyncMode("fallback");
    }

    const onOnline = () => {
      updateSyncMode("fallback");
      refreshNow();
    };
    const onOffline = () => updateSyncMode("offline");

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // Fallback 30-second poll ONLY runs when Realtime is not active.
    const pollInterval = window.setInterval(() => {
      if (
        syncModeRef.current !== "realtime" &&
        document.visibilityState === "visible" &&
        navigator.onLine
      ) {
        router.refresh();
        stampNow();
      }
    }, WORKSPACE_FALLBACK_POLL_MS);

    return () => {
      channelCleanup?.();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearInterval(pollInterval);
    };
  }, [enabled, refreshNow, router, scheduleRealtimeRefresh, stampNow, updateSyncMode]);

  return {
    syncMode,
    lastSyncedAt,
    isRefreshing,
    refreshNow,
  };
}
