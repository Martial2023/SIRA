/**
 * Annuaire de DÉMONSTRATION (données fictives) : garde-fous en base, visibilité hors production, étiquette d'origine,
 * aucune inscription, exclusion de la file de modération. Vraie application NestJS + base de TEST.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApp } from '../src/configurer-app';
import { avecDelaisDeConnexion } from '../src/prisma/delais';
import { organisateurVisible } from '../src/public/public.service';
import { semer } from '../prisma/seed';
import { schemaDeTest, sqlViderTest } from './base-test';

jest.setTimeout(90_000);

const MOT_DE_PASSE = 'Motdepasse-e2e-1';
const ORIGINE = 'http://localhost:5173';
let app: INestApplication;
let prisma: PrismaClient;
let demoId: string;
let campagneId: string;

const anonyme = () => request(app.getHttpServer());
const jours = (n: number) => new Date(Date.now() + n * 86_400_000);

async function connecte(email: string) {
  const agent = request.agent(app.getHttpServer());
  expect((await agent.post('/api/auth/connexion').set('Origin', ORIGINE).send({ email, motDePasse: MOT_DE_PASSE })).status).toBe(200);
  return agent;
}

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  const schema = schemaDeTest(process.env.DATABASE_URL);
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, MOT_DE_PASSE);
  const org = await prisma.organisation.create({
    data: {
      slug: 'demo-pro-test', nom: 'Dr Exemple (démo)', type: 'expert', statutVerification: 'brouillon', ville: 'Cotonou', pays: 'Bénin',
      domaines: ['Paludisme'], services: ['paludisme'], specialite: 'Médecine générale', origineProfil: 'demonstration', statutEditorial: 'publie',
    },
  });
  demoId = org.id;
  const contenu = { identite: { nomPublic: org.nom, accroche: 'Exemple fictif (démo)' }, presentation: { description: 'Fiche fictive', domaines: org.domaines, services: org.services }, localisation: { pays: 'Bénin', ville: 'Cotonou' }, contacts: { reseaux: [] } };
  await prisma.pageOrganisation.create({ data: { organisationId: org.id, statut: 'publie', contenu, contenuPublie: contenu, publieLe: new Date() } });
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
}, 90_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('Annuaire de démonstration', () => {
  it('garde-fous en base : jamais approuvée, aucune source officielle, aucun membre', async () => {
    await expect(prisma.organisation.update({ where: { id: demoId }, data: { statutVerification: 'approuve' } })).rejects.toThrow();
    await expect(prisma.organisation.update({ where: { id: demoId }, data: { sourceUrl: 'https://www.who.int' } })).rejects.toThrow();
    const u = await prisma.utilisateur.findFirstOrThrow();
    await expect(prisma.adhesion.create({ data: { utilisateurId: u.id, organisationId: demoId, role: 'proprietaire' } })).rejects.toThrow(/DEMONSTRATION/);
  });

  it('une campagne de démonstration est forcément fermée aux inscriptions', async () => {
    const base = { organisationId: demoId, titre: 'Dépistage (démo)', description: 'Fictif', type: 'depistage' as const, theme: 'prevention', debut: jours(-1), fin: jours(30), ville: 'Cotonou', lieu: 'Centre (démo)', statut: 'publie' as const, publieLe: new Date() };
    await expect(prisma.campagne.create({ data: { ...base, slug: 'demo-ouverte' } })).rejects.toThrow(/DEMONSTRATION/);
    campagneId = (await prisma.campagne.create({ data: { ...base, slug: 'demo-camp-test', inscriptionsOuvertes: false } })).id;
    await expect(prisma.campagne.update({ where: { id: campagneId }, data: { inscriptionsOuvertes: true } })).rejects.toThrow(/DEMONSTRATION/);
  });

  it('annuaire et fiche : visibles hors production, marquées « demonstration », jamais vérifiées, sans contact', async () => {
    const r = await anonyme().get('/api/public/annuaire?ville=Cotonou');
    expect(r.body.elements.find((e: { slug: string }) => e.slug === 'demo-pro-test')).toMatchObject({ origine: 'demonstration', verifie: false });
    const fiche = await anonyme().get('/api/public/organisations/demo-pro-test');
    expect(fiche.status).toBe(200);
    expect(fiche.body).toMatchObject({ origine: 'demonstration', verifie: false, contacts: { reseaux: [] } });
    expect(fiche.body.source).toBeUndefined();
  });

  it('campagne : visible avec un organisateur « demonstration », inscription refusée', async () => {
    const r = await anonyme().get('/api/public/campagnes');
    expect(r.body.elements.find((e: { slug: string }) => e.slug === 'demo-camp-test')).toMatchObject({ inscriptionPossible: false, organisateur: { origine: 'demonstration', verifie: false } });
    const n = await connecte('citoyen@care4all.test');
    const inscription = await n.post(`/api/campagnes/${campagneId}/inscription`).set('Origin', ORIGINE).send({});
    expect(inscription.status).toBe(409);
  });

  it('jamais servies en production', () => {
    const origines = (env: string) => JSON.stringify(organisateurVisible(env));
    expect(origines('production')).not.toContain('demonstration');
    expect(origines('development')).toContain('demonstration');
  });

  it('absentes de la file de modération Studio, et non modifiables par elle', async () => {
    const m = await connecte('moderateur@care4all.test');
    const liste = await m.get('/api/moderation/organisations');
    expect(liste.status).toBe(200);
    expect(liste.body.map((o: { id: string }) => o.id)).not.toContain(demoId);
    expect((await m.patch(`/api/moderation/organisations/${demoId}`).set('Origin', ORIGINE).send({ statut: 'approuve' })).status).toBe(404);
  });
});
