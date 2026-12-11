/**
 * Confirmation automatique des comptes de TEST après 10 secondes (développement, sans fournisseur d'e-mails).
 * Vraie application NestJS + base de TEST Neon (schéma isolé `care4all_test`), délai réel de 10 s,
 * vérification d'adresse EXIGÉE à la connexion.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { chargerConfiguration, CONFIGURATION, DOMAINES_RESERVES } from '../src/config/configuration';
import { configurerApp } from '../src/configurer-app';
import { EmailService } from '../src/email/email.service';
import { avecDelaisDeConnexion } from '../src/prisma/delais';
import { semer } from '../prisma/seed';
import { schemaDeTest, sqlViderTest } from './base-test';

jest.setTimeout(120_000);

const DELAI = 10;
const ORIGINE = 'http://localhost:5173';
const MDP = 'Compte-test-2026';
let app: INestApplication;
let prisma: PrismaClient;
let emails: EmailService;

const agent = () => request.agent(app.getHttpServer());
const post = (a = agent()) => (url: string, corps: object) => a.post(url).set('Origin', ORIGINE).send(corps);
const attendre = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const inscrire = (email: string) =>
  post()('/api/auth/inscription', { prenom: 'Test', nom: 'Auto', email, motDePasse: MDP, consentements: { conditions: true, confidentialite: true } });

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  const schema = schemaDeTest(process.env.DATABASE_URL);
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, 'Motdepasse-e2e-1');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIGURATION)
    .useValue({
      ...chargerConfiguration(),
      verificationEmailObligatoire: true,
      // Service d'e-mails en mode journal : permet de prouver qu'AUCUN e-mail n'est envoyé aux comptes de test.
      email: { smtpUrl: 'journal', expediteur: 'Care4All <test@care4all.test>' },
      confirmationTest: { delaiSecondes: DELAI, domaines: DOMAINES_RESERVES },
    })
    .compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
  emails = app.get(EmailService);
}, 120_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('Compte de test (adresse réservée) — délai contrôlé par le serveur', () => {
  const EMAIL = 'awa.auto@care4all.test';

  it('création : date d’éligibilité enregistrée dans Neon, adresse NON confirmée, aucun e-mail', async () => {
    const avant = Date.now();
    const r = await inscrire(EMAIL);
    expect(r.status).toBe(201);
    expect(r.body.emailVerificationEnvoye).toBe(false);
    expect(r.body.confirmationTest.delaiSecondes).toBeGreaterThanOrEqual(DELAI - 1);
    const u = await prisma.utilisateur.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(u.emailVerifie).toBe(false);
    expect(u.confirmationTestLe!.getTime() - avant).toBeGreaterThanOrEqual((DELAI - 1) * 1000);
    expect(emails.envoyes.filter((m) => m.a === EMAIL)).toEqual([]);
  });

  it('avant 10 s : connexion refusée (vérification exigée) et confirmation « en attente »', async () => {
    const c = await post()('/api/auth/connexion', { email: EMAIL, motDePasse: MDP });
    expect(c.status).toBe(403);
    expect(c.body.code).toBe('EMAIL_NON_VERIFIE');
    const t = await post()('/api/auth/confirmation-test', { email: EMAIL, motDePasse: MDP });
    expect(t.status).toBe(409);
    expect(t.body.code).toBe('CONFIRMATION_EN_ATTENTE');
    expect(t.body.resteSecondes).toBeGreaterThan(0);
    expect((await prisma.utilisateur.findUniqueOrThrow({ where: { email: EMAIL } })).emailVerifie).toBe(false);
  });

  it('mauvais mot de passe : 401, rien n’est confirmé', async () => {
    const t = await post()('/api/auth/confirmation-test', { email: EMAIL, motDePasse: 'Mauvais-2026' });
    expect(t.status).toBe(401);
  });

  it('après 10 s : confirmé, persistant dans Neon ; connexion, déconnexion, reconnexion', async () => {
    await attendre(DELAI + 1);
    expect((await post()('/api/auth/confirmation-test', { email: EMAIL, motDePasse: MDP })).status).toBe(204);
    expect((await prisma.utilisateur.findUniqueOrThrow({ where: { email: EMAIL } })).emailVerifie).toBe(true);

    const a = agent();
    expect((await post(a)('/api/auth/connexion', { email: EMAIL, motDePasse: MDP })).status).toBe(200);
    expect((await a.get('/api/moi')).body.emailVerifie).toBe(true);
    expect((await post(a)('/api/auth/deconnexion', {})).status).toBe(204);
    expect((await a.get('/api/moi')).status).toBe(401);
    expect((await post(a)('/api/auth/connexion', { email: EMAIL, motDePasse: MDP })).status).toBe(200);
    expect((await a.get('/api/moi')).status).toBe(200);
    // Une seconde demande est sans effet (déjà confirmé)
    expect((await post()('/api/auth/confirmation-test', { email: EMAIL, motDePasse: MDP })).status).toBe(204);
  });

  it('sans passer par l’écran : la connexion après le délai confirme aussi (contrôle serveur, pas un minuteur React)', async () => {
    const email = 'kofi.auto@example.org';
    expect((await inscrire(email)).status).toBe(201);
    await attendre(DELAI + 1);
    expect((await post()('/api/auth/connexion', { email, motDePasse: MDP })).status).toBe(200);
    expect((await prisma.utilisateur.findUniqueOrThrow({ where: { email } })).emailVerifie).toBe(true);
  });

  it('les permissions ne changent pas : un compte de test confirmé reste citoyen (Studio et modération refusés)', async () => {
    const a = agent();
    await post(a)('/api/auth/connexion', { email: EMAIL, motDePasse: MDP });
    const moi = (await a.get('/api/moi')).body;
    expect(moi.roles).toEqual(['citoyen']);
    expect(moi.organisations).toEqual([]);
    expect((await a.get('/api/studio/moi')).status).toBe(403);
    expect((await a.get('/api/moderation/organisations')).status).toBe(403);
  });
});

describe('Adresse arbitraire : jamais confirmée automatiquement', () => {
  const EMAIL = 'quelquun.reel@gmail.com';
  it('aucune date d’éligibilité, confirmation refusée, connexion refusée même après le délai', async () => {
    const r = await inscrire(EMAIL);
    expect(r.status).toBe(201);
    expect(r.body.confirmationTest).toBeUndefined();
    expect((await prisma.utilisateur.findUniqueOrThrow({ where: { email: EMAIL } })).confirmationTestLe).toBeNull();
    await attendre(1);
    const t = await post()('/api/auth/confirmation-test', { email: EMAIL, motDePasse: MDP });
    expect(t.status).toBe(403);
    expect(t.body.code).toBe('CONFIRMATION_TEST_NON_ELIGIBLE');
    expect((await post()('/api/auth/connexion', { email: EMAIL, motDePasse: MDP })).status).toBe(403);
    expect((await prisma.utilisateur.findUniqueOrThrow({ where: { email: EMAIL } })).emailVerifie).toBe(false);
  });
});

describe('Candidature Studio d’un compte de test', () => {
  it('adresse confirmée après le délai, mais organisation toujours « soumise » : pas d’accès Studio, aucun e-mail', async () => {
    const email = 'ong.auto@care4all.test';
    const r = await agent()
      .post('/api/studio/candidatures')
      .set('Origin', ORIGINE)
      .field({ profil: 'ong', nom: 'Responsable Auto', email, motDePasse: MDP, organisation: 'ONG Auto (fictive)', fonction: 'Coordinatrice', ville: 'Lomé', conditions: 'true', confidentialite: 'true', exactitude: 'true', examen: 'true' })
      .attach('justificatifs', Buffer.from('%PDF-1.4 test'), { filename: 'recepisse.pdf', contentType: 'application/pdf' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ statut: 'soumis', emailVerificationEnvoye: false, confirmationTest: { delaiSecondes: expect.any(Number) } });
    await attendre(DELAI + 1);
    expect((await post()('/api/auth/confirmation-test', { email, motDePasse: MDP })).status).toBe(204);

    const a = agent();
    expect((await post(a)('/api/auth/connexion', { email, motDePasse: MDP })).status).toBe(200);
    const studio = (await a.get('/api/studio/moi')).body;
    expect(studio.organisation.statutVerification).toBe('soumis');
    expect((await a.put(`/api/studio/organisations/${studio.organisation.id}/page`).set('Origin', ORIGINE).send({})).status).toBe(403);
    expect((await prisma.organisation.findUniqueOrThrow({ where: { id: r.body.organisationId } })).statutVerification).toBe('soumis');
    expect(emails.envoyes.filter((m) => m.a === email)).toEqual([]);
  });
});
