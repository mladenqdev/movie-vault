"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";

import { useUser } from "@/contexts/UserContext";
import { supabase } from "@/lib/supabaseClient";
import { userTopic } from "@/lib/watchroomBroadcast";
import { AppNotification } from "@/types/Notification";
import { formatDate } from "@/lib/helpers/formatting";
import BellIcon from "./icons/BellIcon";

interface NotificationsResponse {
  notifications: AppNotification[];
  unreadCount: number;
}

const NotificationBell = () => {
  const { user } = useUser();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { data, mutate } = useSWR<NotificationsResponse>(
    user?.id ? "/api/notifications" : null
  );

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  // realtime: new notifications pushed to this user's channel
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(userTopic(user.id))
      .on("broadcast", { event: "notification:new" }, ({ payload }) => {
        const notification = payload.notification as AppNotification;
        mutate((prev) => {
          const prevList = prev?.notifications ?? [];
          if (prevList.some((n) => n.id === notification.id)) return prev;
          return {
            notifications: [notification, ...prevList].slice(0, 30),
            unreadCount: (prev?.unreadCount ?? 0) + 1,
          };
        }, false);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, mutate]);

  // close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const markAllRead = async () => {
    if (unreadCount === 0) return;
    // optimistic
    mutate(
      (prev) =>
        prev
          ? {
              notifications: prev.notifications.map((n) => ({
                ...n,
                read: true,
              })),
              unreadCount: 0,
            }
          : prev,
      false
    );
    try {
      await fetch("/api/notifications/read", { method: "POST" });
    } catch (error) {
      console.error("Failed to mark notifications read:", error);
    }
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) markAllRead();
  };

  const handleClick = (n: AppNotification) => {
    setOpen(false);
    if (n.link) router.push(n.link);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={handleToggle}
        aria-label="Notifications"
        className="relative flex items-center justify-center text-white hover:text-gray-300"
      >
        <BellIcon width={22} height={22} />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[10px] min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[85vw] bg-gray-800 border border-gray-600 rounded-lg shadow-lg z-[80] overflow-hidden">
          <div className="px-4 py-2 border-b border-gray-700 text-sm font-semibold text-white">
            Notifications
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-6 text-sm text-gray-400 text-center">
                No notifications yet.
              </p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={`w-full text-left px-4 py-3 border-b border-gray-700/60 hover:bg-gray-700/50 transition-colors ${
                    n.read ? "opacity-70" : ""
                  }`}
                >
                  <p className="text-sm text-gray-100">{n.message}</p>
                  <p className="text-[11px] text-gray-400 mt-1">
                    {formatDate(n.createdAt)}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
