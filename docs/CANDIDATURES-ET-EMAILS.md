# Candidatures Studio et e-mails transactionnels

> Lot du 12/12/2026. La migration `20261212100000_candidatures_emails` est **additive** : elle crée deux tables et ajoute une colonne.
> - Elle a été appliquée sur le schéma de test `care4all_test`.
> - **Elle n'est pas appliquée sur `public`.** Il faut votre accord, puis `npm --prefix api run db:deploy`.

## 1. Candidature Care4All Studio

Route `POST /api/studio/candidatures`, au format `multipart/form-data`. Elle est publique, mais limitée à 10 tentatives par minute.

| Élément | Règle |
|---|---|
| Champs | Profil (`ong`, `expert` ou `structure`), nom complet, e-mail, mot de passe, organisation, fonction, ville, numéro (facultatif) |
| Mot de passe | Au moins 8 caractères, dont une lettre et un chiffre. Même règle dans l'interface. |
| Engagements obligatoires | Conditions d'utilisation, politique de confidentialité, exactitude des informations, examen par une personne |
| Justificatifs | De 1 à 5 fichiers PDF, JPEG ou PNG, 10 Mo maximum chacun. Le type est vérifié sur le **contenu** du fichier, pas sur son nom. |
| Création | En **une seule transaction** : compte du responsable, organisation au statut « soumis », adhésion « propriétaire » et justificatifs. En cas d'erreur, rien n'est créé. |
| Confidentialité | Le dossier et les justificatifs ne sont jamais renvoyés par les routes publiques. Ils sont réservés aux modérateurs. |
| Accès Studio | Aucun accès avant approbation par la modération (403). Le candidat peut suivre son dossier. |

Réponses de la route :

| Code | Cas |
|---|---|
| 201 | Candidature enregistrée. La réponse contient `emailVerificationEnvoye`. |
| 400 | Données invalides, fichier refusé ou justificatif manquant |
| 409 | Adresse e-mail déjà utilisée |
| 413 | Fichier de plus de 10 Mo |
| 429 | Trop de tentatives |

Modération :
- **Liste des organisations** : `GET /api/moderation/organisations?statut=soumis` renvoie le dossier, le responsable et la liste des justificatifs (sans leur contenu).
- **Téléchargement d'un justificatif** : `GET /api/moderation/organisations/:id/justificatifs/:justificatifId`.
  - Le fichier est toujours envoyé en pièce jointe, sans mise en cache.
  - L'en-tête `nosniff` et une politique de sécurité stricte empêchent qu'il soit interprété comme une page.

**Limite connue** : les justificatifs sont stockés dans PostgreSQL. C'est suffisant pour un volume de démarrage. Au-delà, il faudra prévoir un stockage d'objets privé.

## 2. E-mails

Variables à définir dans `api/.env` (voir `api/.env.example`) :

| Variable | Rôle |
|---|---|
| `SMTP_URL` | Serveur SMTP du fournisseur, par exemple `smtps://IDENTIFIANT:MOT_DE_PASSE@smtp-relay.exemple.com:465` |
| `EMAIL_EXPEDITEUR` | Expéditeur, par exemple `Care4All <ne-pas-repondre@votre-domaine>` |
| `URL_APPLICATION` | Adresse de l'application utilisée dans les liens |

Comportement selon la configuration :

| Configuration | Ce qui se passe |
|---|---|
| Rien de configuré | Aucun e-mail n'est envoyé, et l'application le dit. En développement, le lien de réinitialisation s'affiche dans le journal du serveur. |
| `SMTP_URL=journal` | Mode développement et tests : les messages sont gardés en mémoire et affichés dans le journal. |
| Production | `SMTP_URL` et `EMAIL_EXPEDITEUR` sont obligatoires : l'API refuse de démarrer sans eux. |

E-mails envoyés :

| E-mail | Lien | Validité |
|---|---|---|
| Confirmation d'adresse | `/app/verifier-email?jeton=…` | 48 h, usage unique |
| Mot de passe oublié | `/app/mot-de-passe-oublie?jeton=…` | 30 min, usage unique ; toutes les sessions sont fermées après le changement |
| Accusé de réception de candidature | — | — |

Nouvelles routes :

| Route | Réponse |
|---|---|
| `POST /api/auth/email/verification` | 204 si l'adresse est confirmée ; 400 `JETON_INVALIDE` si le lien est invalide, expiré ou déjà utilisé |
| `POST /api/auth/email/verification/renvoi` | Toujours 202 (aucune divulgation). `emailEnvoye` indique si un service d'envoi est configuré. |
| `POST /api/auth/mot-de-passe/oubli` | Renvoie désormais `{ emailEnvoye }`, identique que le compte existe ou non |

Écrans :
- `/app/verifier-email` : la confirmation se fait sur un bouton explicite, pour qu'un logiciel qui ouvre les liens automatiquement ne consomme pas le lien. Le jeton est retiré de l'adresse dès l'ouverture de la page.
- Connexion refusée parce que l'adresse n'est pas confirmée : un bouton « Renvoyer le lien de confirmation » apparaît.
- Mot de passe oublié : le formulaire « Choisir un nouveau mot de passe » s'affiche à l'ouverture du lien.

**À fournir par le porteur du projet** : un compte chez un fournisseur d'e-mails et un domaine d'envoi vérifié (SPF et DKIM). Il faut ensuite renseigner les variables ci-dessus dans `api/.env`, sans jamais les envoyer dans une conversation.

## 3. Développement : confirmation automatique des comptes de test (sans fournisseur d'e-mails)

En attendant le choix d'un fournisseur SMTP, les comptes de test peuvent être confirmés automatiquement après 10 secondes.

**Activation, uniquement par l'environnement du serveur**, dans `api/.env` :

```
CONFIRMATION_TEST_AUTO_SECONDES=10
VERIFICATION_EMAIL_OBLIGATOIRE=true   # pour tester le parcours réel (connexion refusée avant confirmation)
```

**Garde-fous :**
- L'API refuse de démarrer si la variable est présente en production.
- Elle refuse aussi si la base n'est pas une base locale ou une base Neon de développement ou de test (`care4all_dev`, `care4all_db`, `care4all_test`). C'est la même garde que le script de seed.
- Seules les adresses `@care4all.test`, `@example.com`, `@example.net` et `@example.org` sont éligibles : la liste est fermée, la correspondance exacte et les sous-domaines refusés. Aucune variable ne permet d'en ajouter. Une adresse Gmail, `.com` ou `.net` quelconque n'est jamais confirmée automatiquement.
- Le délai est décidé par le serveur. À la création du compte, il enregistre dans Neon la date d'éligibilité (`Utilisateur.confirmationTestLe`). Il la vérifie ensuite :
  - quand l'écran appelle `POST /api/auth/confirmation-test`, ce qui exige l'e-mail et le mot de passe du compte ;
  - à chaque connexion. Le compte est donc confirmé même si l'écran a été fermé.
- Rien ne peut l'activer depuis l'URL ou le navigateur. L'interface ne l'affiche que si le serveur l'annonce dans sa réponse.
- Le code d'interface est exclu de la version publique (`MODE === 'production'`). `npm run verifier:public` vérifie son absence.
- Aucun e-mail n'est envoyé à une adresse de test, et l'écran ne prétend jamais le contraire.
- Les rôles ne changent pas. Un compte de test confirmé reste « citoyen ». Une candidature Studio reste « soumise » : seule la modération peut l'approuver. Pour tester les espaces approuvés, il faut utiliser les comptes fictifs du seed.
- `npm run dev:apercu` n'est pas concerné : ses sessions sont fictives et n'appellent pas le serveur.

**Parcours :**
1. Création du compte ; l'écran affiche « Compte créé — confirmation de test en cours ».
2. Après 10 s, le serveur confirme l'adresse et l'écran affiche « Adresse de test confirmée » avec le bouton « Se connecter ».
3. En cas d'échec, l'écran affiche un message et le bouton « Réessayer ».

## 4. Tests

| Suite | Contenu |
|---|---|
| `api/test/candidatures-emails.e2e-spec.ts` (sur `care4all_test`) | Candidature complète ; dossier privé ; accès Studio refusé avant approbation ; fichier déguisé refusé ; 409 ; téléchargement réservé à la modération ; confirmation d'adresse ; renvoi du lien ; réinitialisation par e-mail |
| `e2e-formulaires/` | Écrans de candidature, de confirmation et de renvoi face à toutes les réponses du serveur |
| Tests unitaires | Détection du type réel des fichiers, nettoyage des noms de fichiers, configuration des e-mails |
