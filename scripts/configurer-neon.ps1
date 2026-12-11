<#
.SYNOPSIS
  Configure la connexion de l'API Care4All à Neon (base unique care4all_db) en une seule étape.

.DESCRIPTION
  Collez UNE adresse de connexion Neon (avec ou sans « Connection pooling », peu importe) : la saisie est
  masquée et n'apparaît jamais à l'écran. Le script :
  - vérifie qu'il s'agit bien d'une adresse Neon et de la base care4all_db (ou care4all_dev) ;
  - déduit les deux variantes : avec pooling (hôte en « -pooler ») et directe (sans « -pooler ») ;
  - écrit api/.env      : développement, schéma public
              api/.env.test : tests, schéma séparé care4all_test (vidé par les tests, public jamais touché) ;
  - affiche un résumé avec le mot de passe masqué.
  Les deux fichiers sont ignorés par Git.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\configurer-neon.ps1
  powershell -ExecutionPolicy Bypass -File scripts\configurer-neon.ps1 -Forcer   # remplace des fichiers existants
#>
param([switch]$Forcer)
$ErrorActionPreference = 'Stop'
$api = Join-Path (Split-Path -Parent $PSScriptRoot) 'api'
$fichierEnv = Join-Path $api '.env'
$fichierEnvTest = Join-Path $api '.env.test'

if (((Test-Path $fichierEnv) -or (Test-Path $fichierEnvTest)) -and -not $Forcer) {
  Write-Host 'api\.env ou api\.env.test existe déjà. Relancez avec -Forcer pour les remplacer.' -ForegroundColor Yellow
  exit 1
}

# 1) Presse-papiers (recommandé : « Copy snippet » dans Neon, puis lancer le script) ; 2) sinon saisie masquée.
$adresse = ''
try { $adresse = ((Get-Clipboard -Raw) -replace '\s+', ' ').Trim() } catch { }
if ($adresse -match 'postgres(?:ql)?://') {
  Write-Host 'Adresse Neon trouvée dans le presse-papiers.'
  Set-Clipboard -Value ' '  # on efface le presse-papiers : le mot de passe n'y reste pas
} else {
  Write-Host 'Aucune adresse dans le presse-papiers. Dans Neon : Connect > base care4all_db > Copy snippet, puis relancez ce script.'
  Write-Host '(Ou collez-la ici ; la saisie reste invisible.)'
  $secret = Read-Host -AsSecureString 'Adresse de connexion Neon'
  $adresse = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)) -replace '\s+', ' ').Trim()
}

# Neon propose parfois « psql 'postgresql://...' » : on garde uniquement l'adresse
if ($adresse -match "(postgres(?:ql)?://[^'`"\s]+)") { $adresse = $Matches[1] }

$motif = '^postgres(?:ql)?://(?<identite>[^@/]+)@(?<hote>[^/:?]+)(?::(?<port>\d+))?/(?<base>[^?]+)(?:\?(?<params>.*))?$'
if ($adresse -notmatch $motif) { throw "Ce n'est pas une adresse PostgreSQL valide ($($adresse.Length) caractère(s) reçu(s)). Dans Neon : Connect > Copy snippet, puis relancez le script." }
$identite = $Matches.identite; $hote = $Matches.hote; $base = $Matches.base; $params = $Matches.params
if ($identite -notmatch ':') { throw "L'adresse ne contient pas de mot de passe : utilisez « Copy snippet » dans Neon." }
if ($hote -notmatch '\.neon\.tech$') { throw "Ce n'est pas une adresse Neon (hôte : $hote)." }
if ($base -notin @('care4all_db', 'care4all_dev')) { throw "Base « $base » : choisissez la base care4all_db dans la fenêtre Connect de Neon." }

# Hôte avec et sans pooling : seule la première partie change (ep-xxxx-pooler.… / ep-xxxx.…)
$premier, $reste = $hote -split '\.', 2
$premierDirect = $premier -replace '-pooler$', ''
$hotePooler = "$premierDirect-pooler.$reste"
$hoteDirect = "$premierDirect.$reste"

# Paramètres : on garde ceux de Neon (sslmode, channel_binding…) sauf ceux que l'on fixe nous-mêmes
$gardes = @()
if ($params) { $gardes = $params -split '&' | Where-Object { $_ -and ($_ -notmatch '^(pgbouncer|connect_timeout|schema)=') } }
if (-not ($gardes -match '^sslmode=')) { $gardes += 'sslmode=require' }
$base_params = $gardes -join '&'

$urlPooler = "postgresql://$identite@$hotePooler/$base`?$base_params&pgbouncer=true&connect_timeout=15"
$urlDirect = "postgresql://$identite@$hoteDirect/$base`?$base_params&connect_timeout=15"
$urlTest = "$urlDirect&schema=care4all_test"

$commun = @"
PORT=3000
ORIGINES_AUTORISEES=http://localhost:5173,http://127.0.0.1:5173
SESSION_DUREE_JOURS=7
SESSION_INACTIVITE_HEURES=72
VERIFICATION_EMAIL_OBLIGATOIRE=false
"@
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($fichierEnv, "NODE_ENV=development`n# Neon, base $base, schema public (developpement)`nDATABASE_URL=$urlPooler`nDIRECT_URL=$urlDirect`n$commun`nSEED_MOT_DE_PASSE=`n", $utf8)
[IO.File]::WriteAllText($fichierEnvTest, "NODE_ENV=test`n# Neon, base $base, schema care4all_test (vide par les tests ; public jamais touche)`nDATABASE_URL=$urlTest`nDIRECT_URL=$urlTest`n$commun", $utf8)
$adresse = $null; $identite = $null

$masquer = { param($u) $u -replace '://([^:]+):[^@]+@', '://$1:••••@' }
Write-Host ''
Write-Host 'Terminé. Fichiers écrits (mot de passe masqué ci-dessous) :' -ForegroundColor Green
Write-Host '  api\.env'
Write-Host ("    DATABASE_URL = " + (& $masquer $urlPooler))
Write-Host ("    DIRECT_URL   = " + (& $masquer $urlDirect))
Write-Host '  api\.env.test'
Write-Host ("    DATABASE_URL = DIRECT_URL = " + (& $masquer $urlTest))
Write-Host ''
Write-Host 'Étapes suivantes :  cd api ; npm run db:deploy ; npm run db:seed ; npm run dev'
