-- Nouvelle origine de fiche : démonstration (données FICTIVES pour les tests et les démonstrations).
-- Migration séparée : PostgreSQL n'autorise pas l'usage d'une valeur d'énumération dans la transaction qui l'ajoute.
ALTER TYPE "OrigineProfil" ADD VALUE 'demonstration';
