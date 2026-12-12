-- Retour arrière de 20261213100000_communaute. ATTENTION : supprime toutes les questions, réponses et
-- signalements de la Communauté, ainsi que les pseudonymes.
BEGIN;
DROP TABLE "SignalementCommunaute";
DROP TABLE "ReponseCommunaute";
DROP TABLE "QuestionCommunaute";
DROP INDEX "Utilisateur_pseudonyme_minuscule_key";
ALTER TABLE "Utilisateur" DROP CONSTRAINT "Utilisateur_pseudonyme_check";
ALTER TABLE "Utilisateur" DROP COLUMN "pseudonyme";
DROP TYPE "StatutMessage";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213100000_communaute';
COMMIT;
