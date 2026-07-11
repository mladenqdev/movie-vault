import prisma from "@/lib/prisma";
import { broadcastToTopic, userTopic } from "@/lib/watchroomBroadcast";

export type NotificationType = "watchroom_invite";

interface CreateNotificationArgs {
  userId: string;
  type: NotificationType;
  message: string;
  link?: string;
}

/**
 * Persist a notification for a user and push it to their live channel so an
 * open tab updates the bell instantly. Best-effort: a broadcast failure never
 * blocks the write (the client picks it up on next fetch).
 */
export async function createNotification({
  userId,
  type,
  message,
  link,
}: CreateNotificationArgs) {
  const notification = await prisma.notification.create({
    data: { userId, type, message, link },
  });

  await broadcastToTopic(userTopic(userId), "notification:new", {
    notification,
  });

  return notification;
}
