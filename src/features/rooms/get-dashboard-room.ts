import { findDashboardRoomMembership } from "./repository";

export type { DashboardRoomPortal } from "./repository";

export async function getUserPublicRoom(userId: string) {
  return findDashboardRoomMembership(userId);
}
