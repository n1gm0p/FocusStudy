import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import {
  FocusGoal,
  FocusMode,
  PetSpecies,
} from "../src/generated/prisma/enums";
import { hashPassword } from "../src/lib/password";

const DEV_USER = {
  username: "dev",
  email: "dev@focusspace.local",
  password: "focus1234",
  // Set so the dev account lands on the dashboard instead of onboarding.
  goal: FocusGoal.CODING,
};

const HOUR_MS = 60 * 60 * 1000;

async function main(): Promise<void> {
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("Refusing to seed a production database");
  }

  const connectionString = process.env["DATABASE_URL"];

  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const passwordHash = await hashPassword(DEV_USER.password);
    const user = await prisma.user.upsert({
      where: { email: DEV_USER.email },
      // Refreshed so the documented dev credentials keep working after reseeds.
      update: {
        username: DEV_USER.username,
        passwordHash,
        goal: DEV_USER.goal,
        isOnboarded: true,
      },
      create: {
        username: DEV_USER.username,
        email: DEV_USER.email,
        passwordHash,
        goal: DEV_USER.goal,
        isOnboarded: true,
      },
    });

    await prisma.pet.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        name: "Mochi",
        species: PetSpecies.CAT,
        experience: 4500,
      },
    });

    const now = Date.now();

    await prisma.focusSession.deleteMany({ where: { userId: user.id } });

    // 54h completed FOCUS so the trust gate for public rooms is unlocked in dev.
    const TRUST_FOCUS_SEC = 54 * 60 * 60;

    await prisma.focusSession.createMany({
      data: [
        {
          userId: user.id,
          mode: FocusMode.FOCUS,
          plannedSec: TRUST_FOCUS_SEC,
          elapsedSec: TRUST_FOCUS_SEC,
          startedAt: new Date(now - TRUST_FOCUS_SEC * 1000 - HOUR_MS),
          completedAt: new Date(now - HOUR_MS),
        },
        {
          userId: user.id,
          mode: FocusMode.FOCUS,
          plannedSec: 1500,
          elapsedSec: 1500,
          startedAt: new Date(now - 2 * HOUR_MS),
          completedAt: new Date(now - 2 * HOUR_MS + 1500 * 1000),
        },
        {
          userId: user.id,
          mode: FocusMode.SHORT_BREAK,
          plannedSec: 300,
          elapsedSec: 300,
          startedAt: new Date(now - HOUR_MS),
          completedAt: new Date(now - HOUR_MS + 300 * 1000),
        },
      ],
    });

    const defaultRooms = [
      {
        slug: "ielts-toefl-prep",
        name: "IELTS / TOEFL Prep",
        description: "Reading & Writing practice",
      },
      {
        slug: "it-algorithms",
        name: "IT & Algorithms",
        description: "Deep coding and problem solving",
      },
      {
        slug: "medicine-anatomy",
        name: "Medicine & Anatomy",
        description: "Heavy memorization and focus",
      },
      {
        slug: "humanities-law",
        name: "Humanities & Law",
        description: "Extensive reading and writing",
      },
      {
        slug: "deep-work-bunker",
        name: "Deep Work Bunker",
        description: "Absolute silence, any topic",
      },
    ] as const;

    const retiredSystemSlugs = [
      "night-coding",
      "deep-study",
      "quiet-library",
      "ege-prof-math",
      "diploma-defense",
    ];

    await prisma.room.deleteMany({
      where: {
        slug: { in: [...retiredSystemSlugs] },
        createdById: null,
      },
    });

    for (const room of defaultRooms) {
      await prisma.room.upsert({
        where: { slug: room.slug },
        update: {
          name: room.name,
          description: room.description,
          createdById: null,
          isSquad: false,
        },
        create: {
          slug: room.slug,
          name: room.name,
          description: room.description,
          createdById: null,
          isSquad: false,
        },
      });
    }

    console.info(`Seeded ${DEV_USER.email} (password: ${DEV_USER.password})`);
    console.info(
      `Seeded rooms: ${defaultRooms.map((room) => room.slug).join(", ")}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
