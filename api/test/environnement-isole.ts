/**
 * Exécuté avant chaque fichier e2e (jest `setupFiles`), donc avant le chargement de Prisma.
 * Prisma charge automatiquement `api/.env` (développement) pour les variables absentes : sans cette précaution,
 * des réglages de développement (confirmation automatique des comptes de test, SMTP) s'appliqueraient aux tests.
 * Une variable définie (même vide) n'est jamais remplacée par Prisma. `.env.test` reste prioritaire.
 */
for (const cle of ['CONFIRMATION_TEST_AUTO_SECONDES', 'APPROBATION_STUDIO_AUTO_SECONDES', 'SMTP_URL', 'EMAIL_EXPEDITEUR', 'URL_APPLICATION']) {
  process.env[cle] ??= '';
}
