-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RoleGlobal" AS ENUM ('citoyen', 'moderateur', 'administrateur');

-- CreateEnum
CREATE TYPE "TypeOrganisation" AS ENUM ('ong', 'expert', 'structure');

-- CreateEnum
CREATE TYPE "StatutVerification" AS ENUM ('brouillon', 'soumis', 'en_verification', 'complement_demande', 'approuve', 'refuse', 'suspendu');

-- CreateEnum
CREATE TYPE "RoleMembre" AS ENUM ('proprietaire', 'editeur', 'contributeur');

-- CreateEnum
CREATE TYPE "StatutContenu" AS ENUM ('brouillon', 'soumis', 'approuve', 'publie', 'refuse', 'archive');

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "motDePasseHash" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "emailVerifie" BOOLEAN NOT NULL DEFAULT false,
    "roles" "RoleGlobal"[] DEFAULT ARRAY['citoyen']::"RoleGlobal"[],
    "conditionsAccepteesLe" TIMESTAMP(3) NOT NULL,
    "confidentialiteAccepteeLe" TIMESTAMP(3) NOT NULL,
    "compteDeTest" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "jetonEmpreinte" TEXT NOT NULL,
    "utilisateurId" UUID NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "derniereActiviteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "revoqueeLe" TIMESTAMP(3),
    "agentUtilisateur" TEXT,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReinitialisationMotDePasse" (
    "id" UUID NOT NULL,
    "jetonEmpreinte" TEXT NOT NULL,
    "utilisateurId" UUID NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "utiliseLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReinitialisationMotDePasse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organisation" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" "TypeOrganisation" NOT NULL,
    "statutVerification" "StatutVerification" NOT NULL DEFAULT 'en_verification',
    "noteModeration" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Adhesion" (
    "utilisateurId" UUID NOT NULL,
    "organisationId" UUID NOT NULL,
    "role" "RoleMembre" NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Adhesion_pkey" PRIMARY KEY ("utilisateurId","organisationId")
);

-- CreateTable
CREATE TABLE "PageOrganisation" (
    "organisationId" UUID NOT NULL,
    "statut" "StatutContenu" NOT NULL DEFAULT 'brouillon',
    "contenu" JSONB NOT NULL,
    "noteModeration" TEXT,
    "misAJourLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PageOrganisation_pkey" PRIMARY KEY ("organisationId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_email_key" ON "Utilisateur"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_jetonEmpreinte_key" ON "Session"("jetonEmpreinte");

-- CreateIndex
CREATE INDEX "Session_utilisateurId_idx" ON "Session"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "ReinitialisationMotDePasse_jetonEmpreinte_key" ON "ReinitialisationMotDePasse"("jetonEmpreinte");

-- CreateIndex
CREATE UNIQUE INDEX "Organisation_slug_key" ON "Organisation"("slug");

-- CreateIndex
CREATE INDEX "Adhesion_organisationId_idx" ON "Adhesion"("organisationId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReinitialisationMotDePasse" ADD CONSTRAINT "ReinitialisationMotDePasse_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Adhesion" ADD CONSTRAINT "Adhesion_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Adhesion" ADD CONSTRAINT "Adhesion_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PageOrganisation" ADD CONSTRAINT "PageOrganisation_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

