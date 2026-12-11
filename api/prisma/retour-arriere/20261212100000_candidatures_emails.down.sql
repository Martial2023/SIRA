-- Retour arrière de 20261212100000_candidatures_emails. ATTENTION : supprime les justificatifs déposés,
-- les dossiers de candidature et les jetons de vérification. À exécuter après sauvegarde (branche Neon),
-- puis supprimer la ligne correspondante de "_prisma_migrations".
BEGIN;
DROP TABLE IF EXISTS "JustificatifCandidature";
DROP TABLE IF EXISTS "VerificationEmail";
ALTER TABLE "Organisation" DROP COLUMN IF EXISTS "dossierCandidature";
COMMIT;
