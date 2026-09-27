"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useSWRConfig } from "swr";
import { createClient, RealtimeChannel } from "@supabase/supabase-js";

/** Private notifications invalidate API caches; no broker payload is app data. */
export default function RealtimeSync() {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (!userId || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const abort = new AbortController();
    let channel: RealtimeChannel | undefined;
    let topic: string | undefined;
    let refreshTimer: ReturnType<typeof setTimeout>;
    let refreshing = false;
    const pending = new Map<string, ReturnType<typeof setTimeout>>();
    const invalidate = (key: string) => {
      if (pending.has(key)) return;
      pending.set(key, setTimeout(() => {
        pending.delete(key);
        if (!abort.signal.aborted) void mutate(key).catch(() => {});
      }, 250));
    };
    const resync = () => {
      void mutate(key => typeof key === "string" && (key.startsWith("/api/watchrooms") || key === "/api/notifications"), undefined, { revalidate: true }).catch(() => {});
    };
    const refresh = async () => {
      if (refreshing || abort.signal.aborted) return;
      refreshing = true;
      clearTimeout(refreshTimer);
      try {
        const response = await fetch("/api/realtime/session", { method: "POST", signal: abort.signal });
        if (!response.ok) {
          await client.removeAllChannels(); channel = undefined; topic = undefined;
          return;
        }
        const credentials = await response.json();
        if (abort.signal.aborted) return;
        await client.realtime.setAuth(credentials.token);
        if (abort.signal.aborted) { client.realtime.disconnect(); return; }
        if (topic !== credentials.topic || !channel) {
          if (channel) await client.removeChannel(channel);
          if (abort.signal.aborted) { client.realtime.disconnect(); return; }
          topic = credentials.topic;
          channel = client.channel(credentials.topic, { config: { private: true } });
          channel.on("broadcast", { event: "invalidate" }, ({ payload }) => {
            if (payload?.resource === "notifications") invalidate("/api/notifications");
            if (payload?.resource === "watchroom" && typeof payload.id === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(payload.id)) {
              invalidate(`/api/watchrooms/${payload.id}`);
              invalidate("/api/watchrooms");
            }
          }).subscribe(status => {
            if (status === "SUBSCRIBED" && !abort.signal.aborted) resync();
          });
        }
      } catch { /* HTTP polling remains available while Realtime is unavailable. */ }
      finally {
        refreshing = false;
        if (!abort.signal.aborted) refreshTimer = setTimeout(refresh, 60000);
      }
    };
    void refresh();
    const onFocus = () => { resync(); void refresh(); };
    window.addEventListener("focus", onFocus);
    return () => {
      abort.abort(); clearTimeout(refreshTimer);
      pending.forEach(clearTimeout);
      window.removeEventListener("focus", onFocus);
      void client.removeAllChannels().then(() => client.realtime.disconnect());
    };
  }, [userId, mutate]);
  return null;
}
