-- =====================================================================================
-- PROPOSITION — NON APPLIQUÉE. Ce fichier est volontairement HORS de prisma/migrations :
-- `prisma migrate deploy` ne peut pas l'exécuter par accident. Après validation, le copier
-- dans prisma/migrations/20261212000000_referentiel_public/migration.sql, mettre à jour
-- schema.prisma (voir docs/REFERENTIEL-ORGANISATIONS-BENIN-TOGO.md §6), puis appliquer
-- d'abord sur le schéma de test `care4all_test`.
--
-- Migration ADDITIVE uniquement : aucune colonne supprimée, aucune donnée modifiée.
-- Toutes les organisations existantes reçoivent origineProfil = 'studio' (valeur par défaut),
-- leur comportement ne change donc pas.
-- Retour arrière : 20261212000000_referentiel_public.down.sql (même dossier).
-- =====================================================================================

-- Origine de la fiche : compte Studio ou référence publique rédigée par Care4All.
CREATE TYPE "OrigineProfil" AS ENUM ('studio', 'reference_publique');
-- Revendication par l'organisation réelle (processus futur, distinct de la validation Studio).
CREATE TYPE "StatutRevendication" AS ENUM ('non_revendique', 'revendication_en_cours', 'revendique');
-- Cycle éditorial d'une fiche de référence publique (relecture par l'équipe Care4All).
CREATE TYPE "StatutEditorial" AS ENUM ('a_verifier', 'verifie', 'publie', 'retire');

ALTER TABLE "Organisation"
  ADD COLUMN "origineProfil"       "OrigineProfil" NOT NULL DEFAULT 'studio',
  ADD COLUMN "statutRevendication" "StatutRevendication",
  ADD COLUMN "statutEditorial"     "StatutEditorial",
  ADD COLUMN "sourceUrl"           TEXT,
  ADD COLUMN "sourceVerifieeLe"    TIMESTAMP(3),
  ADD COLUMN "sourcesConsultees"   TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Une référence publique : est toujours sourcée et datée, a un statut éditorial et de revendication,
-- et n'est JAMAIS « approuvée » au sens de la vérification Studio.
ALTER TABLE "Organisation" ADD CONSTRAINT "Organisation_reference_publique_check" CHECK (
  "origineProfil" <> 'reference_publique' OR (
    "statutVerification" <> 'approuve'
    AND "sourceUrl" IS NOT NULL AND "sourceUrl" ~ '^https://'
    AND "sourceVerifieeLe" IS NOT NULL
    AND "statutEditorial" IS NOT NULL
    AND "statutRevendication" IS NOT NULL
  )
);

CREATE INDEX "Organisation_origineProfil_statutEditorial_idx" ON "Organisation"("origineProfil", "statutEditorial");
CREATE INDEX "Organisation_pays_idx" ON "Organisation"("pays");

-- Garde-fous en base (en plus du code) : une référence publique n'a ni membre (donc ni titulaire),
-- ni campagne. Une revendication future passera par un changement explicite d'origine, après vérification.
CREATE FUNCTION "refuser_si_reference_publique"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Organisation" o WHERE o.id = NEW."organisationId" AND o."origineProfil" = 'reference_publique') THEN
    RAISE EXCEPTION 'REFERENCE_PUBLIQUE: une fiche de référence publique ne peut avoir ni membre ni campagne (table %)', TG_TABLE_NAME
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "Adhesion_reference_publique_trg" BEFORE INSERT OR UPDATE OF "organisationId" ON "Adhesion"
  FOR EACH ROW EXECUTE FUNCTION "refuser_si_reference_publique"();
CREATE TRIGGER "Campagne_reference_publique_trg" BEFORE INSERT OR UPDATE OF "organisationId" ON "Campagne"
  FOR EACH ROW EXECUTE FUNCTION "refuser_si_reference_publique"();
