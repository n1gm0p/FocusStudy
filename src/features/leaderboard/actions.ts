"use server";

import {
  getTopSoloUsers as loadTopSoloUsers,
  getWeeklyRoomLeaderboard as loadWeeklyRoomLeaderboard,
  getWeeklySquadLeaderboard as loadWeeklySquadLeaderboard,
} from "./get-leaderboard";

export async function getWeeklySquadLeaderboard(viewerId: string) {
  return loadWeeklySquadLeaderboard(viewerId);
}

export async function getTopRooms() {
  return loadWeeklyRoomLeaderboard();
}

export async function getTopSoloUsers() {
  return loadTopSoloUsers();
}
