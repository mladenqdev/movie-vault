"use client";

import { useEffect } from "react";
import { useNotification } from "../../contexts/NotificationContext";

export default function NotificationDisplay() {
  const { notification, clearNotification } = useNotification();

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        clearNotification();
      }, 45000);
      return () => clearTimeout(timer);
    }
  }, [notification, clearNotification]);

  if (!notification) return null;

  let bgColor = "bg-blue-500";
  if (notification.type === "success") bgColor = "bg-green-500";
  if (notification.type === "error") bgColor = "bg-red-500";
  if (notification.type === "warning") bgColor = "bg-yellow-500";

  return (
    <div
      className={`fixed bottom-4 left-4 p-4 rounded shadow-lg text-white ${bgColor} z-[999]`}
    >
      {notification.message}
    </div>
  );
}
