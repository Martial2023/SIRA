<#
.SYNOPSIS
  Crée l'environnement PostgreSQL LOCAL de Care4All (développement + tests). À lancer une seule fois.

.DESCRIPTION
  - Demande le mot de passe du super-utilisateur « postgres » (saisie masquée, jamais enregistrée).
  - Crée (ou met à jour) le rôle « care4all_dev », avec un mot de passe ALÉATOIRE et le droit CREATEDB
    (nécessaire aux migrations Prisma), sans droit de super-utilisateur.
  - Crée les bases « care4all_dev » (développement) et « care4all_test » (tests automatisés).
  - Écrit api/.env et api/.env.test (ignorés par Git).
  Réservé à une machine de développement : n'utilisez jamais ce script sur un serveur de production.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\creer-base-dev.ps1
#>
param(
  [string]$PsqlDossier = 'C:\Program Files\PostgreSQL\18\bin',
  [string]$Hote = 'localhost',
  [int]$Port = 5432,
  [switch]$Forcer
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent $PSScriptRoot
$api = Join-Path $racine 'api'
$psql = Join-Path $PsqlDossier 'psql.exe'
if (-not (Test-Path $psql)) { throw "psql introuvable : $psql (précisez -PsqlDossier)" }

$fichierEnv = Join-Path $api '.env'
$fichierEnvTest = Join-Path $api '.env.test'
if ((Test-Path $fichierEnv) -and -not $Forcer) {
  Write-Host "api\.env existe déjà. Relancez avec -Forcer pour régénérer le mot de passe et réécrire les fichiers." -ForegroundColor Yellow
  exit 1
}

$secret = Read-Host -AsSecureString "Mot de passe de l'utilisateur PostgreSQL « postgres »"
$env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret))

# Mot de passe aléatoire (lettres et chiffres uniquement : pas d'échappement dans l'URL)
$alphabet = [char[]]'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
$octets = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($octets)
$motDePasse = -join ($octets | ForEach-Object { $alphabet[$_ % $alphabet.Length] })

function Invoke-Psql([string]$sql, [string]$base = 'postgres') {
  & $psql -h $Hote -p $Port -U postgres -d $base -v ON_ERROR_STOP=1 -q -t -c $sql
  if ($LASTEXITCODE -ne 0) { throw "Échec psql : $sql" }
}

try {
  Write-Host 'Création du rôle care4all_dev…'
  Invoke-Psql "DO `$`$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'care4all_dev') THEN CREATE ROLE care4all_dev LOGIN CREATEDB; END IF; END `$`$;"
  Invoke-Psql "ALTER ROLE care4all_dev WITH LOGIN CREATEDB NOSUPERUSER PASSWORD '$motDePasse';"
  foreach ($base in 'care4all_dev', 'care4all_test') {
    $existe = (Invoke-Psql "SELECT 1 FROM pg_database WHERE datname = '$base';") -join ''
    if (-not $existe.Trim()) {
      Write-Host "Création de la base $base…"
      Invoke-Psql "CREATE DATABASE $base OWNER care4all_dev ENCODING 'UTF8' TEMPLATE template0;"
    } else {
      Write-Host "La base $base existe déjà (conservée)."
    }
  }
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

$commun = @"
PORT=3000
ORIGINES_AUTORISEES=http://localhost:5173,http://127.0.0.1:5173
SESSION_DUREE_JOURS=7
SESSION_INACTIVITE_HEURES=72
VERIFICATION_EMAIL_OBLIGATOIRE=false
"@
$urlDev = "postgresql://care4all_dev:$motDePasse@${Hote}:$Port/care4all_dev?schema=public"
$urlTest = "postgresql://care4all_dev:$motDePasse@${Hote}:$Port/care4all_test?schema=public"
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($fichierEnv, "NODE_ENV=development`nDATABASE_URL=$urlDev`nDIRECT_URL=$urlDev`n$commun`nSEED_MOT_DE_PASSE=`n", $utf8)
[IO.File]::WriteAllText($fichierEnvTest, "NODE_ENV=test`nDATABASE_URL=$urlTest`nDIRECT_URL=$urlTest`n$commun`n", $utf8)

Write-Host ''
Write-Host 'Terminé. Fichiers écrits : api\.env et api\.env.test (non versionnés).' -ForegroundColor Green
Write-Host 'Étapes suivantes :  cd api ; npm run db:migrate ; npm run db:seed ; npm run dev'
