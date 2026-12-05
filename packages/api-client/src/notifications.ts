import { apiPage, apiRequest, query, type Page } from './http';
import type { NotificationSummary, NotificationView } from './generated';

export type NotificationCategory = NotificationView['category'];

export interface NotificationFilter {
  unreadOnly?: boolean;
  category?: NotificationCategory;
  cursor?: string | null;
  limit?: number;
}

/** The signed-in actor's own in-app notifications, newest first. */
export function listNotifications(filter: NotificationFilter = {}, signal?: AbortSignal): Promise<Page<NotificationView>> {
  return apiPage<NotificationView>(
    `/notifications${query({
      unread_only: filter.unreadOnly,
      category: filter.category,
      limit: filter.limit,
      cursor: filter.cursor,
    })}`,
    signal,
  );
}

export function getNotificationSummary(signal?: AbortSignal): Promise<NotificationSummary> {
  return apiRequest<NotificationSummary>('/notifications/summary', { signal });
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest<null>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest<null>('/notifications/read-all', { method: 'POST' });
}
