/**
 * Référentiel public : fiches de référence (non partenaires), campagnes signalées, contenus « phase de test ».
 * Vraie application NestJS + base de TEST (schéma isolé `care4all_test`).
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApp } from '../src/configurer-app';
import { avecDelaisDeConnexion } from '../src/prisma/delais';
import { contenuVisible } from '../src/public/public.service';
import { semer } from '../prisma/seed';
import { schemaDeTest, sqlViderTest } from './base-test';

jest.setTimeout(90_000);

const MOT_DE_PASSE = 'Motdepasse-e2e-1';
const ORIGINE = 'http://localhost:5173';
let app: INestApplication;
let prisma: PrismaClient;
let referenceId: string;
let campagneId: string;

const anonyme = () => request(app.getHttpServer());
const jours = (n: number) => new Date(Date.now() + n * 86_400_000);
const SOURCE = 'https://www.undp.org/fr/node/565536';

async function creerReference(slug: string, statutEditorial: 'publie' | 'a_verifier' = 'publie') {
  const org = await prisma.organisation.create({
    data: {
      slug, nom: `Référence ${slug}`, type: 'structure', statutVerification: 'brouillon', ville: 'Cotonou', pays: 'Bénin',
      domaines: ['Droits des femmes et genre'], services: ['Numéro vert'], origineProfil: 'reference_publique',
      statutRevendication: 'non_revendique', statutEditorial, sourceUrl: SOURCE, sourceVerifieeLe: new Date(), sourcesConsultees: [SOURCE],
    },
  });
  const contenu = { identite: { nomPublic: org.nom, accroche: 'Institution publique' }, presentation: { description: 'Desc', mission: 'Mission', domaines: org.domaines, services: org.services }, localisation: { pays: 'Bénin', ville: 'Cotonou' }, contacts: { telephone: '114', reseaux: [] } };
  await prisma.pageOrganisation.create({ data: { organisationId: org.id, statut: 'publie', contenu, contenuPublie: contenu, publieLe: new Date() } });
  return org.id;
}

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  const schema = schemaDeTest(process.env.DATABASE_URL);
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, MOT_DE_PASSE);
  referenceId = await creerReference('ref-inf-test');
  await creerReference('ref-a-verifier', 'a_verifier');
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
}, 90_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('Garde-fous en base', () => {
  it('une référence publique ne peut être ni approuvée, ni sans source, ni avoir de membre', async () => {
    await expect(prisma.organisation.update({ where: { id: referenceId }, data: { statutVerification: 'approuve' } })).rejects.toThrow();
    await expect(prisma.organisation.update({ where: { id: referenceId }, data: { sourceUrl: 'http://non-securise.example' } })).rejects.toThrow();
    const u = await prisma.utilisateur.findFirstOrThrow();
    await expect(prisma.adhesion.create({ data: { utilisateurId: u.id, organisationId: referenceId, role: 'proprietaire' } })).rejects.toThrow(/REFERENCE_PUBLIQUE/);
  });

  it('une campagne d’une référence publique doit être signalée (source, inscriptions fermées)', async () => {
    const base = { organisationId: referenceId, titre: 'x', description: 'x', type: 'depistage' as const, theme: 'ist-vih', debut: jours(1), ville: 'Cotonou', lieu: 'x' };
    await expect(prisma.campagne.create({ data: { ...base, slug: 'x-sans-source' } })).rejects.toThrow(/REFERENCE_PUBLIQUE/);
    await expect(prisma.campagne.create({ data: { ...base, slug: 'x-ouverte', sourceUrl: SOURCE, sourceNom: 'PNUD', sourceVerifieeLe: new Date() } })).rejects.toThrow();
    const c = await prisma.campagne.create({
      data: { ...base, slug: 'depistage-signale', titre: 'Dépistage signalé', statut: 'publie', publieLe: new Date(), debut: jours(-10), fin: null, gratuit: false, tarif: 'Non précisé', sourceUrl: SOURCE, sourceNom: 'PNUD Bénin', sourceVerifieeLe: new Date(), inscriptionsOuvertes: false },
    });
    campagneId = c.id;
  });

  it('un contenu « phase de test » doit citer au moins une source', async () => {
    const base = { type: 'article' as const, theme: 'vbg', titre: 'x', resume: 'x', corps: { sections: [] }, dureeMinutes: 2, statut: 'publie' as const, publieLe: new Date(), phaseTest: true };
    await expect(prisma.contenu.create({ data: { ...base, slug: 'phase-test-sans-source', sources: [] } })).rejects.toThrow();
    await prisma.contenu.create({ data: { ...base, slug: 'vbg-phase-test', titre: 'Reconnaître les VBG', sources: [{ titre: 'Fiche OMS', editeur: 'OMS', url: 'https://www.who.int/fr' }] } });
  });
});

describe('API publique', () => {
  it('annuaire : la référence publiée apparaît comme « référence publique », non vérifiée ; la référence à vérifier est cachée', async () => {
    const r = await anonyme().get('/api/public/annuaire?pays=B%C3%A9nin');
    const slugs = r.body.elements.map((e: { slug: string }) => e.slug);
    expect(slugs).toContain('ref-inf-test');
    expect(slugs).not.toContain('ref-a-verifier');
    expect(r.body.elements.find((e: { slug: string }) => e.slug === 'ref-inf-test')).toMatchObject({ origine: 'reference_publique', verifie: false });
    const fiche = await anonyme().get('/api/public/organisations/ref-inf-test');
    expect(fiche.status).toBe(200);
    expect(fiche.body.source).toMatchObject({ url: SOURCE });
    expect((await anonyme().get('/api/public/organisations/ref-a-verifier')).status).toBe(404);
  });

  it('campagne signalée sans date de fin : visible un mois, avec sa source et sans inscription possible', async () => {
    const r = await anonyme().get('/api/public/campagnes');
    const c = r.body.elements.find((e: { slug: string }) => e.slug === 'depistage-signale');
    expect(c).toMatchObject({ inscriptionPossible: false, signalee: { nom: 'PNUD Bénin', url: SOURCE }, organisateur: { origine: 'reference_publique', verifie: false } });

    const n = request.agent(app.getHttpServer());
    expect((await n.post('/api/auth/connexion').set('Origin', ORIGINE).send({ email: 'citoyen@care4all.test', motDePasse: MOT_DE_PASSE })).status).toBe(200);
    const inscription = await n.post(`/api/campagnes/${campagneId}/inscription`).set('Origin', ORIGINE).send({});
    expect(inscription.status).toBe(409);
    expect(inscription.body.code).toBe('INSCRIPTIONS_FERMEES');
    await expect(prisma.inscriptionCampagne.create({ data: { campagneId, utilisateurId: (await prisma.utilisateur.findFirstOrThrow()).id } })).rejects.toThrow(/INSCRIPTIONS_FERMEES/);

    await prisma.campagne.update({ where: { id: campagneId }, data: { debut: jours(-40) } });
    const apres = await anonyme().get('/api/public/campagnes');
    expect(apres.body.elements.map((e: { slug: string }) => e.slug)).not.toContain('depistage-signale');
  });

  it('contenu « phase de test » : visible hors production, sans relecture annoncée, et jamais en production', async () => {
    const r = await anonyme().get('/api/public/contenus/vbg-phase-test');
    expect(r.status).toBe(200);
    expect(r.body.phaseTest).toBe(true);
    expect(r.body.relecture).toBeUndefined();
    expect(contenuVisible('production')).toEqual({ statut: 'publie', phaseTest: false });
    expect(contenuVisible('development')).toEqual({ statut: 'publie' });
  });
});
