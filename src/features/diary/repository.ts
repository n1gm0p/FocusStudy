import { prisma } from "@/lib/prisma";

export function sumCompletedFocusSecInRange(
  userId: string,
  start: Date,
  end: Date,
): Promise<number> {
  return prisma.focusSession
    .aggregate({
      where: {
        userId,
        mode: "FOCUS",
        completedAt: { not: null },
        startedAt: { gte: start, lt: end },
      },
      _sum: { elapsedSec: true },
    })
    .then((result) => result._sum.elapsedSec ?? 0);
}

export function findReflectionForLocalDate(userId: string, localDate: string) {
  return prisma.dailyReflection.findUnique({
    where: {
      userId_localDate: {
        userId,
        localDate,
      },
    },
    select: { id: true, content: true, createdAt: true },
  });
}

export function createDailyReflection(data: {
  userId: string;
  localDate: string;
  content: string;
}) {
  return prisma.dailyReflection.create({
    data,
    select: { id: true },
  });
}

export type DiaryArchiveEntry = {
  id: string;
  localDate: string;
  content: string;
};

export function listReflectionsForUser(
  userId: string,
): Promise<DiaryArchiveEntry[]> {
  return prisma.dailyReflection.findMany({
    where: { userId },
    orderBy: { localDate: "desc" },
    select: { id: true, localDate: true, content: true },
  });
}
