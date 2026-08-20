import { listRoomsWithPresence, type RoomListItem } from "./repository";

export type { RoomListItem };

export type RoomsListSections = {
  systemRooms: RoomListItem[];
  communityRooms: RoomListItem[];
};

export async function getRoomsList(): Promise<RoomsListSections> {
  const rooms = await listRoomsWithPresence();

  return {
    systemRooms: rooms.filter((room) => room.createdById === null),
    communityRooms: rooms.filter((room) => room.createdById !== null),
  };
}
