-- Retour arrière de 20261219000100_annuaire_demonstration (et suppression des fiches de démonstration).
-- La valeur d'énumération 'demonstration' (20261219000000) reste : PostgreSQL ne sait pas la retirer simplement ;
-- elle est sans effet une fois les fiches supprimées.
BEGIN;
DELETE FROM "Organisation" WHERE "origineProfil" = 'demonstration';
DROP TRIGGER "Campagne_demonstration_trg" ON "Campagne";
DROP FUNCTION "campagne_demonstration_fermee"();
ALTER TABLE "Organisation" DROP CONSTRAINT "Organisation_demonstration_check";
CREATE OR REPLACE FUNCTION "refuser_adhesion_reference_publique"() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Organisation" o WHERE o.id = NEW."organisationId" AND o."origineProfil" = 'reference_publique') THEN
    RAISE EXCEPTION 'REFERENCE_PUBLIQUE: une fiche de référence publique ne peut pas avoir de membre'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DELETE FROM "_prisma_migrations" WHERE migration_name IN ('20261219000100_annuaire_demonstration');
COMMIT;
