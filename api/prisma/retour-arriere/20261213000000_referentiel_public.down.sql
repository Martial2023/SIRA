-- Retour arrière de 20261213000000_referentiel_public.
-- ATTENTION : supprime les fiches de référence publique et leurs campagnes signalées, et dépublie
-- les contenus « phase de test » (la contrainte d'origine exige une relecture).
BEGIN;
UPDATE "Contenu" SET statut = 'brouillon', "publieLe" = NULL WHERE "phaseTest" AND statut = 'publie' AND "reluLe" IS NULL;
ALTER TABLE "Contenu" DROP CONSTRAINT "Contenu_phase_test_sources_check";
ALTER TABLE "Contenu" DROP CONSTRAINT "Contenu_publication_relue_check";
ALTER TABLE "Contenu" ADD CONSTRAINT "Contenu_publication_relue_check"
  CHECK ("statut" <> 'publie' OR ("reluLe" IS NOT NULL AND "relecteurNom" IS NOT NULL AND "publieLe" IS NOT NULL));
ALTER TABLE "Contenu" DROP COLUMN "phaseTest";

DROP TRIGGER "InscriptionCampagne_ouverte_trg" ON "InscriptionCampagne";
DROP FUNCTION "refuser_inscription_fermee"();
DROP TRIGGER "Campagne_reference_publique_trg" ON "Campagne";
DROP FUNCTION "campagne_reference_publique_signalee"();
DELETE FROM "Organisation" WHERE "origineProfil" = 'reference_publique';
ALTER TABLE "Campagne" DROP CONSTRAINT "Campagne_signalee_check";
ALTER TABLE "Campagne" DROP COLUMN "sourceUrl", DROP COLUMN "sourceNom", DROP COLUMN "sourceVerifieeLe", DROP COLUMN "inscriptionsOuvertes";

DROP TRIGGER "Adhesion_reference_publique_trg" ON "Adhesion";
DROP FUNCTION "refuser_adhesion_reference_publique"();
DROP INDEX "Organisation_pays_idx";
DROP INDEX "Organisation_origineProfil_statutEditorial_idx";
ALTER TABLE "Organisation" DROP CONSTRAINT "Organisation_reference_publique_check";
ALTER TABLE "Organisation" DROP COLUMN "origineProfil", DROP COLUMN "statutRevendication", DROP COLUMN "statutEditorial",
  DROP COLUMN "sourceUrl", DROP COLUMN "sourceVerifieeLe", DROP COLUMN "sourcesConsultees";
DROP TYPE "StatutEditorial";
DROP TYPE "StatutRevendication";
DROP TYPE "OrigineProfil";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213000000_referentiel_public';
COMMIT;
