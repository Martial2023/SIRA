-- Confirmation automatique des comptes de TEST (développement uniquement). Migration ADDITIVE : une colonne
-- facultative, aucune donnée modifiée. Retour arrière : prisma/retour-arriere/20261212200000_confirmation_test.down.sql

-- AlterTable
ALTER TABLE "Utilisateur" ADD COLUMN     "confirmationTestLe" TIMESTAMP(3);

