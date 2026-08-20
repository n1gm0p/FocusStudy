-- AlterTable
ALTER TABLE "User" DROP COLUMN "avatarFrame",
DROP COLUMN "background",
DROP COLUMN "palette";

-- DropEnum
DROP TYPE "AvatarFrame";

-- DropEnum
DROP TYPE "ThemeBackground";

-- DropEnum
DROP TYPE "ThemePalette";
