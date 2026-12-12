-- =====================================================================================
-- Référentiel public (Bénin / Togo), campagnes signalées et contenus « phase de test ».
-- Migration ADDITIVE : aucune colonne supprimée, aucune donnée modifiée. Les organisations,
-- campagnes et contenus existants gardent exactement le même comportement (valeurs par défaut).
-- Retour arrière : prisma/retour-arriere/20261213000000_referentiel_public.down.sql
-- Les fonctions des déclencheurs figent le schéma courant (SET search_path FROM CURRENT) : Prisma qualifie
-- ses requêtes par le schéma sans fixer search_path, et le corps d'une fonction serait sinon résolu dans « public ».
-- =====================================================================================

-- ----------------------------------------------------------------- Organisations
-- Origine de la fiche : compte Studio, ou référence publique rédigée par Care4All à partir de sources publiques.
CREATE TYPE "OrigineProfil" AS ENUM ('studio', 'reference_publique');
CREATE TYPE "StatutRevendication" AS ENUM ('non_revendique', 'revendication_en_cours', 'revendique');
CREATE TYPE "StatutEditorial" AS ENUM ('a_verifier', 'verifie', 'publie', 'retire');

ALTER TABLE "Organisation"
  ADD COLUMN "origineProfil"       "OrigineProfil" NOT NULL DEFAULT 'studio',
  ADD COLUMN "statutRevendication" "StatutRevendication",
  ADD COLUMN "statutEditorial"     "StatutEditorial",
  ADD COLUMN "sourceUrl"           TEXT,
  ADD COLUMN "sourceVerifieeLe"    TIMESTAMP(3),
  ADD COLUMN "sourcesConsultees"   TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Une référence publique est toujours sourcée et datée, et n'est JAMAIS « approuvée » au sens Studio
-- (elle n'est ni partenaire ni membre de Care4All).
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

-- Une référence publique n'a aucun membre (donc aucun titulaire de compte).
CREATE FUNCTION "refuser_adhesion_reference_publique"() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Organisation" o WHERE o.id = NEW."organisationId" AND o."origineProfil" = 'reference_publique') THEN
    RAISE EXCEPTION 'REFERENCE_PUBLIQUE: une fiche de référence publique ne peut pas avoir de membre'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Adhesion_reference_publique_trg" BEFORE INSERT OR UPDATE OF "organisationId" ON "Adhesion"
  FOR EACH ROW EXECUTE FUNCTION "refuser_adhesion_reference_publique"();

-- ----------------------------------------------------------------- Campagnes signalées
-- Campagne réelle organisée hors de Care4All, signalée avec sa source officielle. Pas d'inscription via Care4All.
ALTER TABLE "Campagne"
  ADD COLUMN "sourceUrl"            TEXT,
  ADD COLUMN "sourceNom"            TEXT,
  ADD COLUMN "sourceVerifieeLe"     TIMESTAMP(3),
  ADD COLUMN "inscriptionsOuvertes" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Campagne" ADD CONSTRAINT "Campagne_signalee_check" CHECK (
  "sourceUrl" IS NULL OR (
    "sourceUrl" ~ '^https://' AND "sourceNom" IS NOT NULL AND "sourceVerifieeLe" IS NOT NULL AND NOT "inscriptionsOuvertes"
  )
);

-- Une campagne rattachée à une référence publique est forcément une campagne signalée (sourcée, sans inscription).
CREATE FUNCTION "campagne_reference_publique_signalee"() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF NEW."sourceUrl" IS NULL AND EXISTS (
    SELECT 1 FROM "Organisation" o WHERE o.id = NEW."organisationId" AND o."origineProfil" = 'reference_publique'
  ) THEN
    RAISE EXCEPTION 'REFERENCE_PUBLIQUE: une campagne d''une référence publique doit être signalée avec sa source'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Campagne_reference_publique_trg" BEFORE INSERT OR UPDATE ON "Campagne"
  FOR EACH ROW EXECUTE FUNCTION "campagne_reference_publique_signalee"();

-- Aucune inscription sur une campagne fermée aux inscriptions (garde-fou en plus de l'API).
CREATE FUNCTION "refuser_inscription_fermee"() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Campagne" c WHERE c.id = NEW."campagneId" AND NOT c."inscriptionsOuvertes") THEN
    RAISE EXCEPTION 'INSCRIPTIONS_FERMEES: cette campagne n''accepte pas d''inscription via Care4All'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "InscriptionCampagne_ouverte_trg" BEFORE INSERT ON "InscriptionCampagne"
  FOR EACH ROW EXECUTE FUNCTION "refuser_inscription_fermee"();

-- ----------------------------------------------------------------- Contenus « phase de test »
-- Contenu rédigé à partir de sources officielles et publié AVANT relecture médicale, uniquement en phase de test :
-- l'API ne le sert jamais en production et la PWA affiche « En cours de relecture médicale ».
ALTER TABLE "Contenu" ADD COLUMN "phaseTest" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Contenu" DROP CONSTRAINT "Contenu_publication_relue_check";
ALTER TABLE "Contenu" ADD CONSTRAINT "Contenu_publication_relue_check" CHECK (
  "statut" <> 'publie' OR (
    "publieLe" IS NOT NULL AND (("reluLe" IS NOT NULL AND "relecteurNom" IS NOT NULL) OR "phaseTest")
  )
);
-- Un contenu en phase de test cite toujours au moins une source.
ALTER TABLE "Contenu" ADD CONSTRAINT "Contenu_phase_test_sources_check" CHECK (
  NOT "phaseTest" OR (jsonb_typeof("sources") = 'array' AND jsonb_array_length("sources") > 0)
);
