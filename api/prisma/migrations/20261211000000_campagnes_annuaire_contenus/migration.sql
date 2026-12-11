-- Lot S2 : campagnes, inscriptions, annuaire public, contenus Santé & Conseils.
-- Migration ADDITIVE : aucune table, colonne ni donnée existante n'est supprimée ou modifiée.
-- Retour arrière : prisma/retour-arriere/20261211000000_campagnes_annuaire_contenus.down.sql
-- Note : l'écart constaté sur l'énumération "RoleMembre" (valeur 'new_value' ajoutée hors migration
-- dans le schéma public) est volontairement laissé intact.

-- CreateEnum
CREATE TYPE "TypeCampagne" AS ENUM ('campagne', 'depistage', 'collecte_sang', 'sensibilisation');

-- CreateEnum
CREATE TYPE "StatutInscription" AS ENUM ('confirmee', 'annulee', 'presente', 'absente');

-- CreateEnum
CREATE TYPE "TypeContenu" AS ENUM ('article', 'capsule', 'video');

-- AlterEnum
ALTER TYPE "RoleGlobal" ADD VALUE 'relecteur_sante';

-- AlterTable
ALTER TABLE "Organisation" ADD COLUMN     "domaines" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "enAvant" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pays" TEXT,
ADD COLUMN     "services" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "specialite" TEXT,
ADD COLUMN     "ville" TEXT;

-- AlterTable
ALTER TABLE "PageOrganisation" ADD COLUMN     "contenuPublie" JSONB,
ADD COLUMN     "publieLe" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Campagne" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "organisationId" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" "TypeCampagne" NOT NULL,
    "theme" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3),
    "horaires" TEXT,
    "pays" TEXT NOT NULL DEFAULT 'Bénin',
    "ville" TEXT NOT NULL,
    "lieu" TEXT NOT NULL,
    "adresse" TEXT,
    "conditions" TEXT,
    "gratuit" BOOLEAN NOT NULL DEFAULT true,
    "tarif" TEXT,
    "places" INTEGER,
    "statut" "StatutContenu" NOT NULL DEFAULT 'brouillon',
    "noteModeration" TEXT,
    "publieLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campagne_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InscriptionCampagne" (
    "id" UUID NOT NULL,
    "campagneId" UUID NOT NULL,
    "utilisateurId" UUID NOT NULL,
    "statut" "StatutInscription" NOT NULL DEFAULT 'confirmee',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InscriptionCampagne_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contenu" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "TypeContenu" NOT NULL,
    "theme" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "resume" TEXT NOT NULL,
    "corps" JSONB NOT NULL,
    "sources" JSONB NOT NULL,
    "motsCles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dureeMinutes" INTEGER NOT NULL,
    "illustration" TEXT,
    "auteurId" UUID,
    "relecteurId" UUID,
    "relecteurNom" TEXT,
    "relecteurFonction" TEXT,
    "reluLe" TIMESTAMP(3),
    "statut" "StatutContenu" NOT NULL DEFAULT 'brouillon',
    "noteModeration" TEXT,
    "enUne" BOOLEAN NOT NULL DEFAULT false,
    "publieLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "misAJourLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contenu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Campagne_slug_key" ON "Campagne"("slug");

-- CreateIndex
CREATE INDEX "Campagne_statut_debut_idx" ON "Campagne"("statut", "debut");

-- CreateIndex
CREATE INDEX "Campagne_ville_idx" ON "Campagne"("ville");

-- CreateIndex
CREATE INDEX "Campagne_organisationId_idx" ON "Campagne"("organisationId");

-- CreateIndex
CREATE INDEX "InscriptionCampagne_utilisateurId_idx" ON "InscriptionCampagne"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "InscriptionCampagne_campagneId_utilisateurId_key" ON "InscriptionCampagne"("campagneId", "utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "Contenu_slug_key" ON "Contenu"("slug");

-- CreateIndex
CREATE INDEX "Contenu_statut_theme_idx" ON "Contenu"("statut", "theme");

-- CreateIndex
CREATE INDEX "Organisation_statutVerification_type_idx" ON "Organisation"("statutVerification", "type");

-- CreateIndex
CREATE INDEX "Organisation_ville_idx" ON "Organisation"("ville");

-- AddForeignKey
ALTER TABLE "Campagne" ADD CONSTRAINT "Campagne_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionCampagne" ADD CONSTRAINT "InscriptionCampagne_campagneId_fkey" FOREIGN KEY ("campagneId") REFERENCES "Campagne"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscriptionCampagne" ADD CONSTRAINT "InscriptionCampagne_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contenu" ADD CONSTRAINT "Contenu_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contenu" ADD CONSTRAINT "Contenu_relecteurId_fkey" FOREIGN KEY ("relecteurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Règles métier garanties par la base (en plus de l'API)
ALTER TABLE "Contenu" ADD CONSTRAINT "Contenu_publication_relue_check"
  CHECK ("statut" <> 'publie' OR ("reluLe" IS NOT NULL AND "relecteurNom" IS NOT NULL AND "publieLe" IS NOT NULL));
ALTER TABLE "Contenu" ADD CONSTRAINT "Contenu_duree_check" CHECK ("dureeMinutes" > 0);
ALTER TABLE "Campagne" ADD CONSTRAINT "Campagne_dates_check" CHECK ("fin" IS NULL OR "fin" >= "debut");
ALTER TABLE "Campagne" ADD CONSTRAINT "Campagne_places_check" CHECK ("places" IS NULL OR "places" >= 0);
ALTER TABLE "Campagne" ADD CONSTRAINT "Campagne_tarif_check" CHECK ("gratuit" OR "tarif" IS NOT NULL);
