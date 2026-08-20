import {
  countUnreadNotifications,
  listNotificationsForUser,
  type NotificationListItem,
} from "./repository";

export type { NotificationListItem };

export async function getNotificationsPage(userId: string): Promise<{
  items: NotificationListItem[];
  unreadCount: number;
}> {
  const [items, unreadCount] = await Promise.all([
    listNotificationsForUser(userId),
    countUnreadNotifications(userId),
  ]);

  return { items, unreadCount };
}
