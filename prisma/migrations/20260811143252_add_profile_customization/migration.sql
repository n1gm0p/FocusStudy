-- CreateEnum
CREATE TYPE "ThemePalette" AS ENUM ('MIDNIGHT', 'LAVENDER', 'AURORA', 'WARM_LIBRARY', 'MIST');

-- CreateEnum
CREATE TYPE "ThemeBackground" AS ENUM ('NONE', 'STARS', 'GRADIENT', 'PAPER', 'NIGHT_WINDOW', 'FOG');

-- CreateEnum
CREATE TYPE "AvatarFrame" AS ENUM ('SIMPLE', 'LUNAR', 'FOLIAGE', 'PIXEL', 'CONSTELLATION');

-- CreateEnum
CREATE TYPE "FocusStatus" AS ENUM ('IN_FOCUS', 'GETTING_READY', 'ON_BREAK', 'QUIET_MODE');

-- CreateEnum
CREATE TYPE "InterestBadge" AS ENUM ('CODING', 'STUDY', 'LANGUAGES', 'DESIGN', 'WRITING');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarFrame" "AvatarFrame" NOT NULL DEFAULT 'SIMPLE',
ADD COLUMN     "background" "ThemeBackground" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "interest" "InterestBadge",
ADD COLUMN     "palette" "ThemePalette" NOT NULL DEFAULT 'MIST',
ADD COLUMN     "status" "FocusStatus";
