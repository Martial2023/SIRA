-- Candidatures Studio et e-mails (migration ADDITIVE : aucune colonne supprimée, aucune donnée modifiée).
-- - Organisation.dossierCandidature : dossier privé de la candidature (modération uniquement).
-- - VerificationEmail : jetons de confirmation d'adresse e-mail (empreinte seulement).
-- - JustificatifCandidature : pièces jointes privées (PDF/JPEG/PNG, 10 Mo maximum).
-- Retour arrière : prisma/retour-arriere/20261212100000_candidatures_emails.down.sql

-- AlterTable
ALTER TABLE "Organisation" ADD COLUMN     "dossierCandidature" JSONB;

-- CreateTable
CREATE TABLE "VerificationEmail" (
    "id" UUID NOT NULL,
    "jetonEmpreinte" TEXT NOT NULL,
    "utilisateurId" UUID NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "utiliseLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationEmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JustificatifCandidature" (
    "id" UUID NOT NULL,
    "organisationId" UUID NOT NULL,
    "nomFichier" TEXT NOT NULL,
    "typeMime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "empreinteSha256" TEXT NOT NULL,
    "contenu" BYTEA NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JustificatifCandidature_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VerificationEmail_jetonEmpreinte_key" ON "VerificationEmail"("jetonEmpreinte");

-- CreateIndex
CREATE INDEX "VerificationEmail_utilisateurId_idx" ON "VerificationEmail"("utilisateurId");

-- CreateIndex
CREATE INDEX "JustificatifCandidature_organisationId_idx" ON "JustificatifCandidature"("organisationId");

-- AddForeignKey
ALTER TABLE "VerificationEmail" ADD CONSTRAINT "VerificationEmail_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JustificatifCandidature" ADD CONSTRAINT "JustificatifCandidature_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Garde-fous en base (en plus des contrôles de l'API)
ALTER TABLE "JustificatifCandidature" ADD CONSTRAINT "JustificatifCandidature_fichier_check"
  CHECK ("taille" > 0 AND "taille" <= 10485760 AND "typeMime" IN ('application/pdf', 'image/jpeg', 'image/png'));
