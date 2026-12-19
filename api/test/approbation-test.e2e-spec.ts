/**
 * PHASE DE TEST : approbation automatique des candidatures Studio après un délai (APPROBATION_STUDIO_AUTO_SECONDES).
 * Vraie application NestJS + base de TEST (schéma isolé `care4all_test`), délai réel de 15 s.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { chargerConfiguration, CONFIGURATION } from '../src/config/configuration';
import { configurerApp } from '../src/configurer-app';
import { avecDelaisDeConnexion } from '../src/prisma/delais';
import { semer } from '../prisma/seed';
import { schemaDeTest, sqlViderTest } from './base-test';

jest.setTimeout(90_000);

const DELAI = 15;
const ORIGINE = 'http://localhost:5173';
const MDP = 'Candidature-2026';
const PDF = Buffer.from('%PDF-1.4\n% justificatif de test\n');
let app: INestApplication;
let prisma: PrismaClient;

const attendre = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

function candidature(email: string, organisation: string) {
  const r = request(app.getHttpServer()).post('/api/studio/candidatures').set('Origin', ORIGINE);
  const valeurs: Record<string, string> = {
    profil: 'ong', nom: 'Awa Responsable', email, motDePasse: MDP, organisation, fonction: 'Coordinatrice', ville: 'Cotonou',
    conditions: 'true', confidentialite: 'true', exactitude: 'true', examen: 'true',
  };
  for (const [k, v] of Object.entries(valeurs)) r.field(k, v);
  return r.attach('justificatifs', PDF, { filename: 'recepisse.pdf', contentType: 'application/pdf' });
}

async function connecter(email: string) {
  const a = request.agent(app.getHttpServer());
  const c = await a.post('/api/auth/connexion').set('Origin', ORIGINE).send({ email, motDePasse: MDP });
  expect(c.status).toBe(200);
  return a;
}

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  const schema = schemaDeTest(process.env.DATABASE_URL);
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, 'Motdepasse-e2e-1');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIGURATION)
    .useValue({ ...chargerConfiguration(), verificationEmailObligatoire: false, approbationTest: { delaiSecondes: DELAI } })
    .compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
}, 90_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('Approbation automatique (phase de test)', () => {
  it('avant le délai : dossier « soumis », date annoncée, espace fermé ; après : approuvé et espace ouvert', async () => {
    const r = await candidature('awa@phase-test.example', 'ONG Phase de test (fictive)');
    expect(r.status).toBe(201);
    expect(r.body.approbationTest).toEqual({ delaiSecondes: DELAI });

    const a = await connecter('awa@phase-test.example');
    const moi = await a.get('/api/moi');
    const org = moi.body.organisations[0];
    expect(org.statutVerification).toBe('soumis');
    expect(new Date(org.approbationAutoLe).getTime()).toBeGreaterThan(Date.now());
    expect((await a.get(`/api/studio/organisations/${org.id}/page`)).body.code).toBe('ORGANISATION_NON_APPROUVEE');

    await attendre(DELAI + 1);
    const apres = await a.get('/api/moi');
    expect(apres.body.organisations[0].statutVerification).toBe('approuve');
    expect(apres.body.organisations[0].approbationAutoLe).toBeUndefined();
    expect((await a.get(`/api/studio/organisations/${org.id}/page`)).status).toBe(200);
    const enBase = await prisma.organisation.findUniqueOrThrow({ where: { id: org.id } });
    expect(enBase.noteModeration).toMatch(/phase de test/);
  });

  it('une décision de la modération avant l’échéance l’emporte (pas d’approbation automatique)', async () => {
    await candidature('bio@phase-test.example', 'ONG Refusée (fictive)').expect(201);
    const a = await connecter('bio@phase-test.example');
    const org = (await a.get('/api/moi')).body.organisations[0];
    await prisma.organisation.update({ where: { id: org.id }, data: { statutVerification: 'refuse' } });
    await attendre(DELAI + 1);
    const apres = (await a.get('/api/moi')).body.organisations[0];
    expect(apres.statutVerification).toBe('refuse');
    expect(apres.approbationAutoLe).toBeUndefined();
  });

});
