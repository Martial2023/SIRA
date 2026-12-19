-- =====================================================================================
-- Annuaire de démonstration : garde-fous en base pour les fiches FICTIVES (origineProfil = 'demonstration').
-- Migration ADDITIVE : aucune donnée existante modifiée.
-- Retour arrière : prisma/retour-arriere/20261219000100_annuaire_demonstration.down.sql
-- =====================================================================================

-- Une fiche de démonstration n'est jamais « vérifiée », n'invoque aucune source officielle et a un statut éditorial.
ALTER TABLE "Organisation" ADD CONSTRAINT "Organisation_demonstration_check" CHECK (
  "origineProfil" <> 'demonstration' OR (
    "statutVerification" <> 'approuve'
    AND "sourceUrl" IS NULL
    AND "statutEditorial" IS NOT NULL
  )
);

-- Ni une référence publique ni une fiche de démonstration ne peuvent avoir de membre.
CREATE OR REPLACE FUNCTION "refuser_adhesion_reference_publique"() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Organisation" o WHERE o.id = NEW."organisationId" AND o."origineProfil" = 'reference_publique') THEN
    RAISE EXCEPTION 'REFERENCE_PUBLIQUE: une fiche de référence publique ne peut pas avoir de membre'
      USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "Organisation" o WHERE o.id = NEW."organisationId" AND o."origineProfil" = 'demonstration') THEN
    RAISE EXCEPTION 'DEMONSTRATION: une fiche de démonstration ne peut pas avoir de membre'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- Une campagne de démonstration n'accepte aucune inscription et ne se réclame d'aucune source officielle.
CREATE FUNCTION "campagne_demonstration_fermee"() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF (NEW."inscriptionsOuvertes" OR NEW."sourceUrl" IS NOT NULL) AND EXISTS (
    SELECT 1 FROM "Organisation" o WHERE o.id = NEW."organisationId" AND o."origineProfil" = 'demonstration'
  ) THEN
    RAISE EXCEPTION 'DEMONSTRATION: une campagne de démonstration est fermée aux inscriptions et sans source officielle'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Campagne_demonstration_trg" BEFORE INSERT OR UPDATE ON "Campagne"
  FOR EACH ROW EXECUTE FUNCTION "campagne_demonstration_fermee"();
