-- CreateEnum
CREATE TYPE "FocusGoal" AS ENUM ('STUDY', 'CODING', 'WORK', 'READING', 'PERSONAL');

-- AlterEnum: OWL is replaced by BEAR and BUNNY, so the type is recreated.
ALTER TYPE "PetSpecies" RENAME TO "PetSpecies_old";
CREATE TYPE "PetSpecies" AS ENUM ('CAT', 'FOX', 'BEAR', 'BUNNY');
ALTER TABLE "Pet" ALTER COLUMN "species" DROP DEFAULT;
ALTER TABLE "Pet" ALTER COLUMN "species" TYPE "PetSpecies" USING ("species"::text::"PetSpecies");
ALTER TABLE "Pet" ALTER COLUMN "species" SET DEFAULT 'CAT';
DROP TYPE "PetSpecies_old";

-- AlterTable
ALTER TABLE "User" ADD COLUMN "goal" "FocusGoal";
