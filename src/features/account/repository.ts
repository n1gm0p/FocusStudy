import { prisma } from "@/lib/prisma";

export async function deleteUserById(userId: string): Promise<void> {
  await prisma.user.delete({ where: { id: userId } });
}
