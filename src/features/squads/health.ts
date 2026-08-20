import { SQUAD_STATUS_ACTIVE, SQUAD_STATUS_FROZEN } from "./schema";

export type SquadOathMember = {
  userId: string;
  streakDays: number;
};

export type SquadOathDecision =
  | { kind: "frozen" }
  | { kind: "active" }
  | { kind: "breach"; slackerId: string };

/**
 * A missed civil day drops the current streak to 0.
 * A same-day grace (`lastGraceDate === today`) keeps the oath intact.
 */
export function decideSquadOath(input: {
  squadStatus: string;
  lastGraceDate: string | null;
  todayIso: string;
  members: SquadOathMember[];
}): SquadOathDecision {
  if (input.squadStatus === SQUAD_STATUS_FROZEN) {
    return { kind: "frozen" };
  }

  if (input.squadStatus !== SQUAD_STATUS_ACTIVE) {
    return { kind: "active" };
  }

  if (input.members.length < 2) {
    return { kind: "active" };
  }

  if (input.lastGraceDate === input.todayIso) {
    return { kind: "active" };
  }

  const slacker = input.members.find((member) => member.streakDays === 0);

  if (!slacker) {
    return { kind: "active" };
  }

  return { kind: "breach", slackerId: slacker.userId };
}
