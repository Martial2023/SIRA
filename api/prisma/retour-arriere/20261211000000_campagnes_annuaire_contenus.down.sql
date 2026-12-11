-- RETOUR ARRIÈRE du lot S2 (à n'exécuter qu'avec accord explicite : SUPPRIME les campagnes,
-- inscriptions et contenus saisis depuis la migration). Sauvegarde préalable recommandée
-- (Neon : créer une branche ou utiliser la restauration à un instant donné).
--
-- Exécution :  npx prisma db execute --file prisma/retour-arriere/20261211000000_campagnes_annuaire_contenus.down.sql --schema prisma/schema.prisma
-- puis :       DELETE FROM "_prisma_migrations" WHERE migration_name = '20261211000000_campagnes_annuaire_contenus';
-- et remettre prisma/schema.prisma dans son état précédent.
--
-- La valeur 'relecteur_sante' de "RoleGlobal" ne peut pas être retirée simplement par PostgreSQL :
-- elle reste présente mais inutilisée (sans effet sur le code précédent).
BEGIN;
DROP TABLE IF EXISTS "InscriptionCampagne";
DROP TABLE IF EXISTS "Campagne";
DROP TABLE IF EXISTS "Contenu";
DROP TYPE IF EXISTS "StatutInscription";
DROP TYPE IF EXISTS "TypeCampagne";
DROP TYPE IF EXISTS "TypeContenu";
DROP INDEX IF EXISTS "Organisation_statutVerification_type_idx";
DROP INDEX IF EXISTS "Organisation_ville_idx";
ALTER TABLE "Organisation" DROP COLUMN IF EXISTS "domaines", DROP COLUMN IF EXISTS "enAvant", DROP COLUMN IF EXISTS "pays",
  DROP COLUMN IF EXISTS "services", DROP COLUMN IF EXISTS "specialite", DROP COLUMN IF EXISTS "ville";
ALTER TABLE "PageOrganisation" DROP COLUMN IF EXISTS "contenuPublie", DROP COLUMN IF EXISTS "publieLe";
COMMIT;
