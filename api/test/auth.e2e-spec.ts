/**
 * Tests de bout en bout du backend : vraie application NestJS + base PostgreSQL de TEST (api/.env.test).
 * Chaîne vérifiée : HTTP → gardes → services → PostgreSQL, cookies réels.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApp } from '../src/configurer-app';
import { schemaDeTest, sqlViderTest } from './base-test';
import { semer } from '../prisma/seed';
import { avecDelaisDeConnexion } from '../src/prisma/delais';

// La base peut être distante (Neon, Frankfurt) : chaque requête traverse internet, d'où un délai large.
jest.setTimeout(60_000);

const MOT_DE_PASSE = 'Motdepasse-e2e-1';
const ORIGINE = 'http://localhost:5173';
let app: INestApplication;
let prisma: PrismaClient;
const serveur = () => app.getHttpServer();

/** Client avec cookies conservés et origine autorisée (comme le navigateur derrière le relais Vite). */
function navigateur() {
  const agent = request.agent(serveur());
  return {
    agent,
    get: (url: string) => agent.get(url),
    post: (url: string, corps?: object) => agent.post(url).set('Origin', ORIGINE).send(corps ?? {}),
    put: (url: string, corps?: object) => agent.put(url).set('Origin', ORIGINE).send(corps ?? {}),
  };
}

async function connecte(email: string) {
  const n = navigateur();
  const r = await n.post('/api/auth/connexion', { email, motDePasse: MOT_DE_PASSE });
  expect(r.status).toBe(200);
  return n;
}

const orgId = (slug: string) => prisma.organisation.findUniqueOrThrow({ where: { slug } }).then((o) => o.id);

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  const schema = schemaDeTest(process.env.DATABASE_URL); // refuse toute cible qui n'est pas dédiée aux tests
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, MOT_DE_PASSE);
  // Prisma charge api/.env (développement) : ces tests vérifient Sira NON configurée, quelle que soit la machine
  delete process.env.SIRA_API_URL;
  delete process.env.SIRA_API_KEY;
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
}, 60_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('Inscription', () => {
  const nouveau = { prenom: 'Awa', nom: 'Test', email: 'Awa.Nouvelle@care4all.test', motDePasse: 'Bonjour2026', consentements: { conditions: true, confidentialite: true } };

  it('A. crée un compte réel, mot de passe haché en base', async () => {
    const r = await navigateur().post('/api/auth/inscription', nouveau);
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ emailVerificationEnvoye: false });
    const u = await prisma.utilisateur.findUniqueOrThrow({ where: { email: 'awa.nouvelle@care4all.test' } });
    expect(u.motDePasseHash).toMatch(/^\$argon2id\$/);
    expect(u.motDePasseHash).not.toContain(nouveau.motDePasse);
    expect(u.roles).toEqual(['citoyen']);
  });

  it('refuse une adresse déjà utilisée (409), un mot de passe faible et des consentements absents (400)', async () => {
    expect((await navigateur().post('/api/auth/inscription', { ...nouveau, email: 'awa.nouvelle@CARE4ALL.test' })).body.code).toBe('EMAIL_DEJA_UTILISE');
    const faible = await navigateur().post('/api/auth/inscription', { ...nouveau, email: 'x@care4all.test', motDePasse: 'court' });
    expect(faible.status).toBe(400);
    expect(faible.body.code).toBe('VALIDATION');
    const sansConsentement = await navigateur().post('/api/auth/inscription', { ...nouveau, email: 'y@care4all.test', consentements: { conditions: false, confidentialite: true } });
    expect(sansConsentement.status).toBe(400);
  });

  it('refuse les champs inattendus (ex. tentative de s’attribuer un rôle)', async () => {
    const r = await navigateur().post('/api/auth/inscription', { ...nouveau, email: 'z@care4all.test', roles: ['administrateur'] });
    expect(r.status).toBe(400);
  });
});

describe('Connexion, session, déconnexion', () => {
  it('B. connexion : cookie HttpOnly SameSite=Lax, aucun jeton dans le corps', async () => {
    const r = await navigateur().post('/api/auth/connexion', { email: 'citoyen@care4all.test', motDePasse: MOT_DE_PASSE });
    expect(r.status).toBe(200);
    const cookie = String(r.headers['set-cookie']);
    expect(cookie).toMatch(/c4a_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(JSON.stringify(r.body)).not.toMatch(/jeton|token|motDePasse/i);
    expect(r.body).toMatchObject({ email: 'citoyen@care4all.test', roles: ['citoyen'], organisations: [] });
  });

  it('C. mauvais mot de passe et compte inconnu : même refus 401', async () => {
    const a = await navigateur().post('/api/auth/connexion', { email: 'citoyen@care4all.test', motDePasse: 'Faux-mot-1' });
    const b = await navigateur().post('/api/auth/connexion', { email: 'inconnu@care4all.test', motDePasse: 'Faux-mot-1' });
    expect([a.status, b.status]).toEqual([401, 401]);
    expect(a.body.code).toBe('IDENTIFIANTS_INVALIDES');
    expect(b.body).toEqual(a.body);
  });

  it('D, E, F, G. session maintenue, déconnexion réelle, ancien cookie refusé, reconnexion', async () => {
    const n = navigateur();
    const connexion = await n.post('/api/auth/connexion', { email: 'citoyen@care4all.test', motDePasse: MOT_DE_PASSE });
    const cookieBrut = String(connexion.headers['set-cookie']).split(';')[0];
    expect((await n.get('/api/moi')).status).toBe(200);
    expect((await n.get('/api/moi')).status).toBe(200); // « actualisation »

    const deco = await n.post('/api/auth/deconnexion');
    expect(deco.status).toBe(204);
    expect(String(deco.headers['set-cookie'])).toMatch(/c4a_session=;/);

    // F. Le cookie de la session révoquée, rejoué tel quel, n'ouvre plus rien
    const rejeu = await request(serveur()).get('/api/moi').set('Cookie', cookieBrut);
    expect(rejeu.status).toBe(401);
    expect(rejeu.body.code).toBe('NON_AUTHENTIFIE');
    const page = await request(serveur()).get('/api/studio/moi').set('Cookie', cookieBrut);
    expect(page.status).toBe(401);

    // G. Reconnexion : les données du compte sont intactes
    const n2 = await connecte('citoyen@care4all.test');
    expect((await n2.get('/api/moi')).body.prenom).toBe('Aïcha');
  });

  it('H. session expirée : 401 SESSION_EXPIREE et cookie effacé', async () => {
    const n = await connecte('citoyen@care4all.test');
    await prisma.session.updateMany({ where: { revoqueeLe: null, utilisateur: { email: 'citoyen@care4all.test' } }, data: { expireLe: new Date(Date.now() - 1000) } });
    const r = await n.get('/api/moi');
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('SESSION_EXPIREE');
    expect(String(r.headers['set-cookie'])).toMatch(/c4a_session=;/);
  });

  it('Q. changement de compte dans le même navigateur : l’ancienne session est révoquée', async () => {
    const n = await connecte('ong.approuvee@care4all.test');
    expect((await n.get('/api/moi')).body.email).toBe('ong.approuvee@care4all.test');
    const avant = await prisma.session.count({ where: { revoqueeLe: null, utilisateur: { email: 'ong.approuvee@care4all.test' } } });
    await n.post('/api/auth/connexion', { email: 'expert@care4all.test', motDePasse: MOT_DE_PASSE });
    expect((await n.get('/api/moi')).body.email).toBe('expert@care4all.test');
    const apres = await prisma.session.count({ where: { revoqueeLe: null, utilisateur: { email: 'ong.approuvee@care4all.test' } } });
    expect(apres).toBe(avant - 1);
  });

  it('sans session : 401 NON_AUTHENTIFIE', async () => {
    const r = await request(serveur()).get('/api/moi');
    expect(r.status).toBe(401);
    expect(r.body.code).toBe('NON_AUTHENTIFIE');
  });
});

describe('Autorisations Studio (décidées par NestJS)', () => {
  it('J, K. citoyen : /moi accessible, espace professionnel refusé', async () => {
    const n = await connecte('citoyen@care4all.test');
    expect((await n.get('/api/moi')).status).toBe(200);
    expect((await n.get('/api/studio/moi')).body.code).toBe('AUCUNE_ORGANISATION');
    const page = await n.get(`/api/studio/organisations/${await orgId('test-ong-lumiere-communautaire')}/page`);
    expect(page.status).toBe(403);
  });

  it('L. gestionnaire : lit et enregistre la page de SON organisation (persistée en base)', async () => {
    const n = await connecte('ong.approuvee@care4all.test');
    const studio = await n.get('/api/studio/moi');
    expect(studio.body).toMatchObject({ organisation: { nom: 'ONG Lumière Communautaire (fictive)', statutVerification: 'approuve' }, membre: { role: 'proprietaire' } });
    const id = studio.body.organisation.id as string;
    const vide = await n.get(`/api/studio/organisations/${id}/page`);
    expect(vide.status).toBe(200);
    const contenu = { ...vide.body.contenu, identite: { ...vide.body.contenu.identite, nomPublic: 'Lumière (test)' } };
    expect((await n.put(`/api/studio/organisations/${id}/page`, contenu)).status).toBe(200);
    const relu = await (await connecte('ong.approuvee@care4all.test')).get(`/api/studio/organisations/${id}/page`);
    expect(relu.body.contenu.identite.nomPublic).toBe('Lumière (test)');
  });

  it('M. gestionnaire de l’ONG A : données privées de l’ONG B refusées', async () => {
    const n = await connecte('ong.approuvee@care4all.test');
    const idB = await orgId('test-ong-riviere-solidaire');
    expect((await n.get(`/api/studio/organisations/${idB}/page`)).body.code).toBe('ACCES_REFUSE');
    expect((await n.put(`/api/studio/organisations/${idB}/page`, {})).status).toBe(403);
    expect((await n.get(`/api/studio/moi?organisation=${idB}`)).status).toBe(403);
  });

  it('N. ONG en attente : statut visible pour le suivi, espace refusé', async () => {
    const n = await connecte('ong.attente@care4all.test');
    const studio = await n.get('/api/studio/moi');
    expect(studio.body.organisation.statutVerification).toBe('en_verification');
    const page = await n.get(`/api/studio/organisations/${studio.body.organisation.id}/page`);
    expect(page.status).toBe(403);
    expect(page.body.code).toBe('ORGANISATION_NON_APPROUVEE');
  });

  it('expert et structure : chacun son espace', async () => {
    for (const [email, nom] of [['expert@care4all.test', 'Dr Sénan — santé publique (fictif)'], ['structure@care4all.test', 'Centre de santé Les Palmiers (fictif)']]) {
      const n = await connecte(email);
      const s = await n.get('/api/studio/moi');
      expect(s.body.organisation.nom).toBe(nom);
      expect((await n.get(`/api/studio/organisations/${s.body.organisation.id}/page`)).status).toBe(200);
    }
  });

  it('modération : refusée au citoyen et au gestionnaire, accordée au modérateur', async () => {
    expect((await (await connecte('citoyen@care4all.test')).get('/api/moderation/organisations')).status).toBe(403);
    expect((await (await connecte('ong.approuvee@care4all.test')).get('/api/moderation/organisations')).status).toBe(403);
    const r = await (await connecte('moderateur@care4all.test')).get('/api/moderation/organisations?statut=en_verification');
    expect(r.status).toBe(200);
    expect(r.body.map((o: { nom: string }) => o.nom)).toEqual(['Association Horizon Santé (fictive)']);
  });
});

describe('Sécurité transversale', () => {
  it('anti-CSRF : une requête d’écriture venant d’une autre origine est refusée', async () => {
    const r = await request(serveur()).post('/api/auth/connexion').set('Origin', 'https://site-malveillant.example').send({ email: 'citoyen@care4all.test', motDePasse: MOT_DE_PASSE });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('ORIGINE_REFUSEE');
  });

  it('réinitialisation : réponse identique que le compte existe ou non ; jeton invalide refusé', async () => {
    const a = await navigateur().post('/api/auth/mot-de-passe/oubli', { email: 'citoyen@care4all.test' });
    const b = await navigateur().post('/api/auth/mot-de-passe/oubli', { email: 'personne@care4all.test' });
    expect([a.status, b.status]).toEqual([202, 202]);
    // Corps identique (aucune divulgation) et honnête : aucun service d'envoi d'e-mail n'est configuré.
    expect(a.body).toEqual({ emailEnvoye: false });
    expect(b.body).toEqual(a.body);
    const r = await navigateur().post('/api/auth/mot-de-passe/reinitialisation', { jeton: 'x'.repeat(43), motDePasse: 'Nouveau2026' });
    expect(r.body.code).toBe('JETON_INVALIDE');
  });

  it('Sira : aucune réponse simulée (503 SIRA_NON_CONNECTE), et session exigée', async () => {
    expect((await navigateur().post('/api/sira/messages', { message: 'bonjour' })).status).toBe(401);
    const r = await (await connecte('citoyen@care4all.test')).post('/api/sira/messages', { message: 'bonjour' });
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('SIRA_NON_CONNECTE');
  });

  it('confirmation automatique des comptes de test : inexistante sans configuration explicite', async () => {
    const r = await navigateur().post('/api/auth/confirmation-test', { email: 'citoyen@care4all.test', motDePasse: MOT_DE_PASSE });
    expect(r.status).toBe(404);
    const i = await navigateur().post('/api/auth/inscription', {
      prenom: 'Sans', nom: 'Auto', email: 'sans.auto@care4all.test', motDePasse: 'Sans-auto-2026', consentements: { conditions: true, confidentialite: true },
    });
    expect(i.body).toEqual({ emailVerificationEnvoye: false });
  });

  it('santé du service : base joignable', async () => {
    expect((await request(serveur()).get('/api/sante')).body).toEqual({ statut: 'ok', base: 'ok' });
  });
});
