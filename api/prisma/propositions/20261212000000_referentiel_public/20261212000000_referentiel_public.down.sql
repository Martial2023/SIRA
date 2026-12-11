-- Retour arrière de la proposition 20261212000000_referentiel_public (NON appliquée).
-- ATTENTION : supprime d'abord les fiches de référence publique (et leur page) importées,
-- car sans la colonne origineProfil elles redeviendraient indiscernables des organisations Studio.
-- À exécuter dans une transaction, après sauvegarde (branche Neon) ; puis supprimer la ligne
-- correspondante de "_prisma_migrations".
BEGIN;
DELETE FROM "Organisation" WHERE "origineProfil" = 'reference_publique';  -- PageOrganisation : ON DELETE CASCADE

DROP TRIGGER IF EXISTS "Campagne_reference_publique_trg" ON "Campagne";
DROP TRIGGER IF EXISTS "Adhesion_reference_publique_trg" ON "Adhesion";
DROP FUNCTION IF EXISTS "refuser_si_reference_publique"();

DROP INDEX IF EXISTS "Organisation_pays_idx";
DROP INDEX IF EXISTS "Organisation_origineProfil_statutEditorial_idx";
ALTER TABLE "Organisation" DROP CONSTRAINT IF EXISTS "Organisation_reference_publique_check";
ALTER TABLE "Organisation"
  DROP COLUMN IF EXISTS "sourcesConsultees",
  DROP COLUMN IF EXISTS "sourceVerifieeLe",
  DROP COLUMN IF EXISTS "sourceUrl",
  DROP COLUMN IF EXISTS "statutEditorial",
  DROP COLUMN IF EXISTS "statutRevendication",
  DROP COLUMN IF EXISTS "origineProfil";

DROP TYPE IF EXISTS "StatutEditorial";
DROP TYPE IF EXISTS "StatutRevendication";
DROP TYPE IF EXISTS "OrigineProfil";
COMMIT;
