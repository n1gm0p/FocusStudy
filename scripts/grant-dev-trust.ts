import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { FocusMode } from "../src/generated/prisma/enums";

const TRUST_FOCUS_SEC = 24 * 60 * 60;
const HOUR_MS = 60 * 60 * 1000;

async function main(): Promise<void> {
  const connectionString = process.env["DATABASE_URL"];

  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const user = await prisma.user.findUnique({
      where: { username: "dev" },
      select: { id: true },
    });

    if (!user) {
      throw new Error("dev user missing");
    }

    const now = Date.now();

    await prisma.focusSession.create({
      data: {
        userId: user.id,
        mode: FocusMode.FOCUS,
        plannedSec: TRUST_FOCUS_SEC,
        elapsedSec: TRUST_FOCUS_SEC,
        startedAt: new Date(now - TRUST_FOCUS_SEC * 1000 - HOUR_MS),
        completedAt: new Date(now - HOUR_MS),
      },
    });

    const sum = await prisma.focusSession.aggregate({
      where: {
        userId: user.id,
        mode: "FOCUS",
        completedAt: { not: null },
      },
      _sum: { elapsedSec: true },
    });

    console.info(`dev totalFocusSec=${sum._sum.elapsedSec ?? 0}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
