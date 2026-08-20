import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

const createPrismaClient = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
  /** Invalidates the cached client after `prisma generate` (new class identity). */
  prismaClientClass: typeof PrismaClient | undefined;
};

function getPrismaClient() {
  if (
    globalForPrisma.prisma &&
    globalForPrisma.prismaClientClass === PrismaClient
  ) {
    return globalForPrisma.prisma;
  }

  const client = createPrismaClient();

  if (env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
    globalForPrisma.prismaClientClass = PrismaClient;
  }

  return client;
}

export const prisma = getPrismaClient();
