-- Retour arrière de 20261212200000_confirmation_test (après sauvegarde), puis supprimer la ligne de "_prisma_migrations".
ALTER TABLE "Utilisateur" DROP COLUMN IF EXISTS "confirmationTestLe";
