# Mettre en ligne la démonstration Care4All

> Guide préparé le 18/12/2026. L'image Docker de l'API et le site construit ont été essayés en local.
> Les étapes Vercel, Railway et Neon n'ont pas encore été essayées en ligne.

```
Navigateur ──► Vercel (application React) ──/api/*──► Railway (API NestJS) ──► Neon (PostgreSQL)
                                                              └──────────────► Modal (API Sira)
WhatsApp ──► Railway (Evolution + service whatsapp) ─────────────────────────► Modal (API Sira)
```

Vercel relaie `/api/*` vers l'API : le navigateur ne voit qu'une seule adresse, donc la session (cookie `SameSite=Lax`) fonctionne sans changer le code. La feuille de route (lot R) prévoyait tout sur Railway : cette variante est à valider par l'équipe.

## Démonstration, pas production

L'API est lancée avec `NODE_ENV=development`, **avec des données fictives seulement**, pour deux raisons :

- en production, l'API exige un serveur SMTP, et [Railway bloque le SMTP sauf avec l'offre Pro](https://docs.railway.com/networking/outbound-networking) : personne ne pourrait confirmer son adresse e-mail ;
- les contenus de test et le référentiel sont refusés en production, volontairement.

Conséquences : adresses e-mail non vérifiées, aucun e-mail envoyé, liens de réinitialisation de mot de passe écrits dans les logs, documentation technique visible sur `/api/docs`, cookie sans l'attribut `Secure`. Ne saisissez aucune donnée de santé réelle.

## 1. Base de données (Neon)

Les protections du projet n'acceptent les données de test que sur une base locale ou sur une base Neon nommée `care4all_dev` ou `care4all_db`.

- **Victoria a déjà une base Neon** : demandez-lui les deux adresses (`DATABASE_URL` poolée, `DIRECT_URL` directe) par un canal privé. Rien d'autre à faire.
- **Sinon**, créez un projet sur Neon avec une base `care4all_dev`, mettez les deux adresses dans `api/.env` à la place des adresses locales, puis :

  ```bash
  npm --prefix api run db:deploy
  npm --prefix api run db:seed
  CONFIRMER_IMPORT_REFERENTIEL=oui npm --prefix api run referentiel:importer
  CONFIRMER_IMPORT_DEMO=oui npm --prefix api run demo:importer   # annuaire FICTIF de démonstration (facultatif)
  ```

  Les comptes de test, dont un modérateur, sont alors sur Internet : gardez le mot de passe aléatoire écrit dans `api/COMPTES-TEST.local.md`. Remettez ensuite les adresses locales dans `api/.env`.

## 2. API (Railway)

1. Nouveau service depuis le dépôt, nommé `api`, avec **Root Directory** = `/api`. Railway utilise le `Dockerfile` du dossier.
2. **Settings** > **Deploy** : **Pre-deploy Command** = `npx prisma migrate deploy`, **Healthcheck Path** = `/api/sante`.
3. **Variables** :

   ```env
   NODE_ENV=development
   PORT=3000
   DATABASE_URL=<adresse Neon poolée>
   DIRECT_URL=<adresse Neon directe>
   ORIGINES_AUTORISEES=https://<projet>.vercel.app
   URL_APPLICATION=https://<projet>.vercel.app
   PROXYS_DE_CONFIANCE=2
   SIRA_API_URL=https://dj-alone--sira-api.us-east.modal.run
   SIRA_API_KEY=<clé fournie par l'équipe IA pour l'application web>
   # Phase de test : candidatures Studio approuvées automatiquement après 60 s (à retirer avant le pilote)
   APPROBATION_STUDIO_AUTO_SECONDES=60
   ```

4. **Networking** > **Generate Domain**, port 3000. `https://<adresse-api>/api/sante` doit répondre `{"statut":"ok","base":"ok"}`.

## 3. Application web (Vercel)

1. **Add New** > **Project**, puis le dépôt. Le dossier racine est celui du dépôt ; `vercel.json` règle le reste.
2. Aucune variable d'environnement. L'adresse de l'API est écrite dans `vercel.json` (`rewrites`) : modifiez-la si l'API change d'adresse. **Ne mettez jamais la clé Sira dans Vercel.**
3. **Deploy**, puis reportez l'adresse obtenue dans `ORIGINES_AUTORISEES` et `URL_APPLICATION` de l'API.

Avec l'offre gratuite de Vercel et un dépôt GitHub **privé**, seuls les commits du propriétaire du compte Vercel sont déployés, et le dépôt ne doit pas appartenir à une organisation GitHub.

## 4. Vérifications

- [ ] Ouvrir directement `https://<projet>.vercel.app/app/annuaire` : la page s'affiche, pas d'erreur 404.
- [ ] Créer un compte fictif, se connecter, recharger la page : la session est gardée.
- [ ] Poser une question écrite à Sira, puis envoyer une note vocale.
- [ ] Depuis deux réseaux différents (Wi-Fi et 4G), faire 11 connexions ratées sur l'un : l'autre ne doit **pas** être bloqué. Sinon, l'adresse IP réelle n'arrive pas jusqu'à l'API : revoir `PROXYS_DE_CONFIANCE`.

Limite connue : l'adresse Railway de l'API reste publique. En l'appelant directement, on peut contourner la limitation des tentatives par adresse IP. Acceptable pour une démonstration, à traiter avant une vraie mise en ligne.

## 5. WhatsApp

Voir [`services/whatsapp/DEPLOIEMENT-RAILWAY.md`](../services/whatsapp/DEPLOIEMENT-RAILWAY.md). Ajoutez `SIRA_APP_URL=https://<projet>.vercel.app` au service `whatsapp` pour que les fiches contiennent des liens vers l'application.
