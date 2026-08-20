import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type Credentials = {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
};

export type UniqueField = "email" | "username";

export type CreateUserResult =
  | { ok: true; userId: string }
  | { ok: false; conflict: UniqueField };

export function findCredentialsByEmail(
  email: string,
): Promise<Credentials | null> {
  return prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, username: true, passwordHash: true },
  });
}

export async function isEmailTaken(email: string): Promise<boolean> {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  return existing !== null;
}

export async function isUsernameTaken(username: string): Promise<boolean> {
  const existing = await prisma.user.findUnique({
    where: { username },
    select: { id: true },
  });

  return existing !== null;
}

export async function createUser(input: {
  email: string;
  username: string;
  passwordHash: string;
}): Promise<CreateUserResult> {
  try {
    const user = await prisma.user.create({
      data: input,
      select: { id: true },
    });

    return { ok: true, userId: user.id };
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }

    // The driver adapter does not report which constraint failed, so the
    // conflicting field is resolved by re-reading the two unique columns.
    return {
      ok: false,
      conflict: (await isEmailTaken(input.email)) ? "email" : "username",
    };
  }
}

export type PasswordResetTokenRow = {
  id: string;
  email: string;
  token: string;
  expires: Date;
};

export async function replacePasswordResetToken(input: {
  email: string;
  token: string;
  expires: Date;
}): Promise<void> {
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { email: input.email } }),
    prisma.passwordResetToken.create({
      data: {
        email: input.email,
        token: input.token,
        expires: input.expires,
      },
    }),
  ]);
}

export function findPasswordResetToken(
  token: string,
): Promise<PasswordResetTokenRow | null> {
  return prisma.passwordResetToken.findUnique({
    where: { token },
    select: { id: true, email: true, token: true, expires: true },
  });
}

export function deletePasswordResetToken(token: string) {
  return prisma.passwordResetToken.deleteMany({ where: { token } });
}

export async function consumePasswordResetToken(input: {
  email: string;
  token: string;
  passwordHash: string;
}): Promise<void> {
  await prisma.$transaction([
    prisma.user.update({
      where: { email: input.email },
      data: { passwordHash: input.passwordHash },
    }),
    prisma.passwordResetToken.deleteMany({ where: { token: input.token } }),
  ]);
}

/** Guards against the race between the availability check and the insert. */
function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
