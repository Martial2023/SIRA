-- =====================================================================================
-- Communauté : questions / réponses par thème, sous pseudonyme, publication directe + signalements.
-- Migration ADDITIVE : nouvelles tables et une colonne facultative (Utilisateur.pseudonyme).
-- Aucune donnée existante n'est modifiée. Retour arrière : prisma/retour-arriere/20261213100000_communaute.down.sql
-- =====================================================================================

-- CreateEnum
CREATE TYPE "StatutMessage" AS ENUM ('publie', 'masque', 'supprime');

-- AlterTable
ALTER TABLE "Utilisateur" ADD COLUMN     "pseudonyme" TEXT;

-- CreateTable
CREATE TABLE "QuestionCommunaute" (
    "id" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "theme" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "corps" TEXT NOT NULL,
    "statut" "StatutMessage" NOT NULL DEFAULT 'publie',
    "masqueAutomatiquement" BOOLEAN NOT NULL DEFAULT false,
    "noteModeration" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionCommunaute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReponseCommunaute" (
    "id" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "corps" TEXT NOT NULL,
    "statut" "StatutMessage" NOT NULL DEFAULT 'publie',
    "masqueAutomatiquement" BOOLEAN NOT NULL DEFAULT false,
    "noteModeration" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReponseCommunaute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SignalementCommunaute" (
    "id" UUID NOT NULL,
    "auteurId" UUID NOT NULL,
    "questionId" UUID,
    "reponseId" UUID,
    "motif" TEXT NOT NULL,
    "detail" TEXT,
    "traite" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignalementCommunaute_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuestionCommunaute_statut_theme_creeLe_idx" ON "QuestionCommunaute"("statut", "theme", "creeLe");

-- CreateIndex
CREATE INDEX "QuestionCommunaute_auteurId_idx" ON "QuestionCommunaute"("auteurId");

-- CreateIndex
CREATE INDEX "ReponseCommunaute_questionId_statut_creeLe_idx" ON "ReponseCommunaute"("questionId", "statut", "creeLe");

-- CreateIndex
CREATE INDEX "ReponseCommunaute_auteurId_idx" ON "ReponseCommunaute"("auteurId");

-- CreateIndex
CREATE INDEX "SignalementCommunaute_traite_creeLe_idx" ON "SignalementCommunaute"("traite", "creeLe");

-- CreateIndex
CREATE UNIQUE INDEX "SignalementCommunaute_auteurId_questionId_key" ON "SignalementCommunaute"("auteurId", "questionId");

-- CreateIndex
CREATE UNIQUE INDEX "SignalementCommunaute_auteurId_reponseId_key" ON "SignalementCommunaute"("auteurId", "reponseId");

-- AddForeignKey
ALTER TABLE "QuestionCommunaute" ADD CONSTRAINT "QuestionCommunaute_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseCommunaute" ADD CONSTRAINT "ReponseCommunaute_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "QuestionCommunaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseCommunaute" ADD CONSTRAINT "ReponseCommunaute_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignalementCommunaute" ADD CONSTRAINT "SignalementCommunaute_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignalementCommunaute" ADD CONSTRAINT "SignalementCommunaute_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "QuestionCommunaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignalementCommunaute" ADD CONSTRAINT "SignalementCommunaute_reponseId_fkey" FOREIGN KEY ("reponseId") REFERENCES "ReponseCommunaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ----------------------------------------------------------------- Règles garanties par la base
-- Pseudonyme unique sans tenir compte de la casse, 3 à 24 caractères (lettres, chiffres, . _ -).
CREATE UNIQUE INDEX "Utilisateur_pseudonyme_minuscule_key" ON "Utilisateur" (lower("pseudonyme"));
ALTER TABLE "Utilisateur" ADD CONSTRAINT "Utilisateur_pseudonyme_check"
  CHECK ("pseudonyme" IS NULL OR "pseudonyme" ~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9._-]{3,24}$');

-- Longueurs bornées (en plus de la validation de l'API).
ALTER TABLE "QuestionCommunaute" ADD CONSTRAINT "QuestionCommunaute_longueurs_check"
  CHECK (char_length("titre") BETWEEN 8 AND 140 AND char_length("corps") BETWEEN 10 AND 3000);
ALTER TABLE "ReponseCommunaute" ADD CONSTRAINT "ReponseCommunaute_longueurs_check"
  CHECK (char_length("corps") BETWEEN 2 AND 3000);

-- Un signalement vise exactement une cible : une question OU une réponse.
ALTER TABLE "SignalementCommunaute" ADD CONSTRAINT "SignalementCommunaute_cible_check"
  CHECK (("questionId" IS NULL) <> ("reponseId" IS NULL));
