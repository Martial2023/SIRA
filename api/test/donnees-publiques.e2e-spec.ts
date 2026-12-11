/**
 * Lot S2 — données métier publiques : annuaire, campagnes, inscriptions, Santé & Conseils.
 * Vraie application NestJS + base de TEST (schéma isolé `care4all_test`).
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApp } from '../src/configurer-app';
import { avecDelaisDeConnexion } from '../src/prisma/delais';
import { semer } from '../prisma/seed';
import { schemaDeTest, sqlViderTest } from './base-test';

jest.setTimeout(90_000);

const MOT_DE_PASSE = 'Motdepasse-e2e-1';
const ORIGINE = 'http://localhost:5173';
let app: INestApplication;
let prisma: PrismaClient;

function navigateur() {
  const agent = request.agent(app.getHttpServer());
  return {
    get: (url: string) => agent.get(url),
    post: (url: string, corps?: object) => agent.post(url).set('Origin', ORIGINE).send(corps ?? {}),
    put: (url: string, corps?: object) => agent.put(url).set('Origin', ORIGINE).send(corps ?? {}),
    patch: (url: string, corps?: object) => agent.patch(url).set('Origin', ORIGINE).send(corps ?? {}),
    delete: (url: string) => agent.delete(url).set('Origin', ORIGINE),
  };
}
const anonyme = () => request(app.getHttpServer());
async function connecte(email: string) {
  const n = navigateur();
  expect((await n.post('/api/auth/connexion', { email, motDePasse: MOT_DE_PASSE })).status).toBe(200);
  return n;
}
const orgId = (slug: string) => prisma.organisation.findUniqueOrThrow({ where: { slug } }).then((o) => o.id);
const dans = (jours: number) => new Date(Date.now() + jours * 86_400_000).toISOString();

const page = (ville: string, accroche = 'Accompagner les jeunes vers le dépistage') => ({
  identite: { nomPublic: 'ONG Lumière Communautaire', accroche, couleurAccent: 'turquoise' },
  presentation: { description: 'Prévention et dépistage auprès des jeunes.', mission: 'Informer', histoire: 'Créée en 2020', objectifs: 'Dépister', domaines: ['Dépistage', 'Santé des jeunes'] },
  localisation: { pays: 'Bénin', ville, zonesAction: ['Akpakpa'] },
  contacts: { email: 'contact@ong-test.example', telephone: '+229 00 00 00 00', siteWeb: 'javascript:alert(1)', reseaux: [{ reseau: 'facebook', url: 'https://facebook.com/ong-test' }] },
  galerie: [],
});
const campagne = (titre: string, extra: object = {}) => ({
  titre, description: 'Dépistage gratuit et confidentiel, accueil sans rendez-vous.', type: 'depistage', theme: 'ist-vih',
  debut: dans(5), fin: dans(5.3), horaires: '8 h – 15 h', ville: 'Cotonou', lieu: 'Maison des jeunes d’Akpakpa', conditions: 'Ouvert à tous', ...extra,
});
const capsule = {
  type: 'capsule', theme: 'paludisme', titre: 'Paludisme : les bons réflexes', resume: 'Moustiquaire, signes d’alerte et quand consulter.',
  dureeMinutes: 3, sources: [{ titre: 'Fiche paludisme', editeur: 'Organisation de test', url: 'https://exemple.org/paludisme' }],
  diapositives: [{ titre: 'Dormir sous moustiquaire', texte: 'Texte de test non médical.', aRetenir: 'Consulter en cas de fièvre.' }], motsCles: ['Moustiquaire', 'fièvre'],
};

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  const schema = schemaDeTest(process.env.DATABASE_URL);
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, MOT_DE_PASSE);
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
}, 90_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('1. Tables et contraintes', () => {
  it('la base refuse un contenu publié sans relecture (contrainte CHECK) et une campagne aux dates incohérentes', async () => {
    await expect(prisma.contenu.create({ data: { slug: 'x-check', type: 'article', theme: 'prevention', titre: 'x', resume: 'x', corps: {}, sources: [], dureeMinutes: 1, statut: 'publie', publieLe: new Date() } })).rejects.toThrow();
    const org = await orgId('test-ong-lumiere-communautaire');
    await expect(prisma.campagne.create({ data: { slug: 'x-dates', organisationId: org, titre: 'x', description: 'x', type: 'campagne', theme: 'prevention', debut: new Date(dans(2)), fin: new Date(dans(1)), ville: 'Cotonou', lieu: 'x' } })).rejects.toThrow();
  });
});

describe('4. Annuaire', () => {
  it('vide tant qu’aucune page n’est publiée, même avec des organisations approuvées', async () => {
    const r = await anonyme().get('/api/public/annuaire');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ elements: [], total: 0, page: 1 });
  });

  it('publication par la modération → fiche publique, filtres ville et type', async () => {
    const ong = await connecte('ong.approuvee@care4all.test');
    const id = await orgId('test-ong-lumiere-communautaire');
    expect((await ong.put(`/api/studio/organisations/${id}/page`, page('Cotonou'))).status).toBe(200);
    expect((await ong.post(`/api/studio/organisations/${id}/page/soumission`)).status).toBe(200);

    expect((await ong.patch(`/api/moderation/pages/${id}`, { statut: 'publie' })).status).toBe(403); // pas modérateur
    const mod = await connecte('moderateur@care4all.test');
    expect((await mod.patch(`/api/moderation/pages/${id}`, { statut: 'publie', note: 'Note interne de modération' })).status).toBe(200);

    const liste = await anonyme().get('/api/public/annuaire?ville=cotonou&type=ong');
    expect(liste.body.total).toBe(1);
    expect(liste.body.elements[0]).toMatchObject({ slug: 'test-ong-lumiere-communautaire', nom: 'ONG Lumière Communautaire', ville: 'Cotonou', verifie: true, domaines: ['Dépistage', 'Santé des jeunes'] });
    expect((await anonyme().get('/api/public/annuaire?ville=Parakou')).body.total).toBe(0);
    expect((await anonyme().get('/api/public/annuaire?type=expert')).body.total).toBe(0);
    expect((await anonyme().get('/api/public/annuaire?domaine=D%C3%A9pistage')).body.total).toBe(1);
  });

  it('5. la fiche ne contient aucune donnée privée ni URL dangereuse', async () => {
    const r = await anonyme().get('/api/public/organisations/test-ong-lumiere-communautaire');
    expect(r.status).toBe(200);
    expect(r.body.contacts).toEqual({ email: 'contact@ong-test.example', telephone: '+229 00 00 00 00', reseaux: [{ reseau: 'facebook', url: 'https://facebook.com/ong-test' }] });
    const texte = JSON.stringify(r.body);
    for (const interdit of ['noteModeration', 'Note interne', 'ong.approuvee@', 'motDePasse', 'adhesions', 'statutVerification', 'javascript:']) expect(texte).not.toContain(interdit);
  });

  it('une organisation non approuvée n’apparaît jamais, même avec une page publiée', async () => {
    const id = await orgId('test-association-horizon-sante');
    await prisma.pageOrganisation.create({ data: { organisationId: id, statut: 'publie', contenu: page('Cotonou'), contenuPublie: page('Cotonou'), publieLe: new Date() } });
    await prisma.organisation.update({ where: { id }, data: { ville: 'Cotonou' } });
    expect((await anonyme().get('/api/public/annuaire?ville=Cotonou')).body.total).toBe(1);
    expect((await anonyme().get('/api/public/organisations/test-association-horizon-sante')).status).toBe(404);
  });

  it('modifier le brouillon après publication ne change pas la version publique', async () => {
    const ong = await connecte('ong.approuvee@care4all.test');
    const id = await orgId('test-ong-lumiere-communautaire');
    expect((await ong.put(`/api/studio/organisations/${id}/page`, page('Cotonou', 'BROUILLON NON VALIDÉ'))).status).toBe(200);
    const r = await anonyme().get('/api/public/organisations/test-ong-lumiere-communautaire');
    expect(r.status).toBe(200);
    expect(r.body.accroche).toBe('Accompagner les jeunes vers le dépistage');
  });

  it('valide les paramètres (400) et la pagination', async () => {
    expect((await anonyme().get('/api/public/annuaire?limite=500')).status).toBe(400);
    expect((await anonyme().get('/api/public/annuaire?type=hopital')).status).toBe(400);
    expect((await anonyme().get('/api/public/annuaire?inconnu=1')).status).toBe(400);
    expect((await anonyme().get('/api/public/organisations/..%2F..%2Fetc')).status).toBe(404);
    const r = await anonyme().get('/api/public/annuaire?limite=1&page=2');
    expect(r.body).toMatchObject({ elements: [], total: 1, page: 2, limite: 1, pages: 1 });
  });
});

describe('2–3. Campagnes', () => {
  let campagneId = '';
  let slug = '';

  it('cycle Studio → modération ; invisible au public avant publication ; isolement ONG A / B', async () => {
    const ong = await connecte('ong.approuvee@care4all.test');
    const org = await orgId('test-ong-lumiere-communautaire');
    const creee = await ong.post(`/api/studio/organisations/${org}/campagnes`, campagne('Dépistage IST et VIH à Akpakpa'));
    expect(creee.status).toBe(201);
    campagneId = creee.body.id;
    slug = creee.body.slug;
    expect(slug).toMatch(/^depistage-ist-et-vih-a-akpakpa-[a-z0-9]{6}$/);

    const ongB = await connecte('ong.b@care4all.test');
    expect((await ongB.get(`/api/studio/organisations/${org}/campagnes`)).status).toBe(403);
    expect((await ongB.post(`/api/studio/organisations/${org}/campagnes`, campagne('Intrusion'))).status).toBe(403);

    expect((await anonyme().get('/api/public/campagnes')).body.total).toBe(0);
    expect((await anonyme().get(`/api/public/campagnes/${slug}`)).status).toBe(404);

    expect((await ong.post(`/api/studio/organisations/${org}/campagnes/${campagneId}/soumission`)).status).toBe(200);
    const mod = await connecte('moderateur@care4all.test');
    expect((await mod.patch(`/api/moderation/campagnes/${campagneId}`, { statut: 'publie' })).status).toBe(200);
    expect((await ong.put(`/api/studio/organisations/${org}/campagnes/${campagneId}`, campagne('Changement'))).body.code).toBe('CAMPAGNE_PUBLIEE');
  });

  it('liste, fiche par slug et par UUID, sans données de gestion', async () => {
    const liste = await anonyme().get('/api/public/campagnes?statut=publie');
    expect(liste.body.total).toBe(1);
    expect(liste.body.elements[0]).toMatchObject({ slug, ville: 'Cotonou', type: 'depistage', gratuit: true, organisateur: { slug: 'test-ong-lumiere-communautaire', verifie: true } });
    const parSlug = await anonyme().get(`/api/public/campagnes/${slug}`);
    const parId = await anonyme().get(`/api/public/campagnes/${campagneId}`);
    expect(parSlug.status).toBe(200);
    expect(parId.body).toEqual(parSlug.body);
    expect(parSlug.body).toMatchObject({ description: expect.any(String), lieu: 'Maison des jeunes d’Akpakpa', conditions: 'Ouvert à tous', horaires: '8 h – 15 h' });
    for (const k of ['noteModeration', 'organisationId', 'inscriptions', 'statutVerification']) expect(JSON.stringify(parSlug.body)).not.toContain(k);
  });

  it('3. filtres : ville, type, thème, texte, période ; campagnes passées et d’organisations non approuvées exclues', async () => {
    const attente = await orgId('test-association-horizon-sante');
    const ong = await orgId('test-ong-lumiere-communautaire');
    await prisma.campagne.createMany({
      data: [
        { slug: 'passee-test', organisationId: ong, titre: 'Campagne passée', description: 'x', type: 'campagne', theme: 'prevention', debut: new Date(dans(-10)), fin: new Date(dans(-9)), ville: 'Cotonou', lieu: 'x', statut: 'publie', publieLe: new Date() },
        { slug: 'non-approuvee-test', organisationId: attente, titre: 'Org non approuvée', description: 'x', type: 'campagne', theme: 'prevention', debut: new Date(dans(3)), ville: 'Cotonou', lieu: 'x', statut: 'publie', publieLe: new Date() },
        { slug: 'porto-novo-test', organisationId: ong, titre: 'Collecte de sang', description: 'x', type: 'collecte_sang', theme: 'don-de-sang', debut: new Date(dans(20)), ville: 'Porto-Novo', lieu: 'Stade', statut: 'publie', publieLe: new Date(), places: 1 },
      ],
    });
    const total = async (q: string) => (await anonyme().get(`/api/public/campagnes${q}`)).body.total;
    expect(await total('')).toBe(2);
    expect(await total('?ville=porto-novo')).toBe(1);
    expect(await total('?type=depistage')).toBe(1);
    expect(await total('?theme=don-de-sang')).toBe(1);
    expect(await total('?q=akpakpa')).toBe(1);
    expect(await total(`?du=${encodeURIComponent(dans(10))}`)).toBe(1);
    expect(await total(`?au=${encodeURIComponent(dans(10))}`)).toBe(1);
    expect((await anonyme().get('/api/public/campagnes/passee-test')).status).toBe(200); // fiche consultable (historique)
    expect((await anonyme().get('/api/public/campagnes/non-approuvee-test')).status).toBe(404);
    expect((await anonyme().get('/api/public/campagnes?du=pas-une-date')).status).toBe(400);
    expect((await anonyme().get('/api/public/campagnes?statut=brouillon')).status).toBe(400);
  });

  it('inscription : session exigée, idempotente, places, annulation, origine refusée', async () => {
    expect((await anonyme().post(`/api/campagnes/${campagneId}/inscription`).set('Origin', ORIGINE)).status).toBe(401);
    const citoyen = await connecte('citoyen@care4all.test');
    const a = await citoyen.post(`/api/campagnes/${campagneId}/inscription`);
    expect(a.status).toBe(201);
    expect(a.body).toMatchObject({ campagneId, statut: 'confirmee', campagne: { slug } });
    const b = await citoyen.post(`/api/campagnes/${campagneId}/inscription`);
    expect(b.status).toBe(200);
    expect(await prisma.inscriptionCampagne.count({ where: { campagneId } })).toBe(1);

    const complet = await prisma.campagne.findUniqueOrThrow({ where: { slug: 'porto-novo-test' } });
    expect((await citoyen.post(`/api/campagnes/${complet.id}/inscription`)).status).toBe(201);
    const expert = await connecte('expert@care4all.test');
    const refus = await expert.post(`/api/campagnes/${complet.id}/inscription`);
    expect([refus.status, refus.body.code]).toEqual([409, 'COMPLET']);
    expect((await anonyme().get('/api/public/campagnes/porto-novo-test')).body.placesRestantes).toBe(0);

    const passee = await prisma.campagne.findUniqueOrThrow({ where: { slug: 'passee-test' } });
    expect((await citoyen.post(`/api/campagnes/${passee.id}/inscription`)).status).toBe(404);

    const mes = await citoyen.get('/api/moi/inscriptions');
    expect(mes.body.map((i: { campagne: { slug: string } }) => i.campagne.slug).sort()).toEqual([slug, 'porto-novo-test'].sort());

    const annulation = await citoyen.delete(`/api/campagnes/${complet.id}/inscription`);
    expect(annulation.body.statut).toBe('annulee');
    expect((await expert.post(`/api/campagnes/${complet.id}/inscription`)).status).toBe(201); // la place libérée est reprise

    const pirate = await request(app.getHttpServer()).post(`/api/campagnes/${campagneId}/inscription`).set('Origin', 'https://pirate.example');
    expect(pirate.status).toBe(403);
  });
});

describe('6–7. Santé & Conseils', () => {
  let id = '';
  let slug = '';

  it('7. brouillon, relu ou non : jamais visible ; publication impossible sans relecture', async () => {
    const citoyen = await connecte('citoyen@care4all.test');
    expect((await citoyen.post('/api/redaction/contenus', capsule)).status).toBe(403);

    const mod = await connecte('moderateur@care4all.test');
    const cree = await mod.post('/api/redaction/contenus', capsule);
    expect(cree.status).toBe(201);
    ({ id, slug } = cree.body);
    expect((await anonyme().get(`/api/public/contenus/${slug}`)).status).toBe(404);
    expect((await mod.patch(`/api/redaction/contenus/${id}/publication`, { statut: 'publie' })).body.code).toBe('RELECTURE_REQUISE');

    expect((await mod.post(`/api/redaction/contenus/${id}/soumission`)).status).toBe(200);
    expect((await mod.post(`/api/redaction/contenus/${id}/relecture`, { fonction: 'Médecin', avis: 'valide' })).status).toBe(403); // pas relecteur
    const relecteur = await connecte('relecteur@care4all.test');
    expect((await relecteur.post(`/api/redaction/contenus/${id}/relecture`, { fonction: 'Médecin (test)', avis: 'valide' })).status).toBe(200);
    expect((await anonyme().get('/api/public/contenus')).body.total).toBe(0); // approuvé ≠ publié
    expect((await mod.patch(`/api/redaction/contenus/${id}/publication`, { statut: 'publie' })).status).toBe(200);
  });

  it('6. contenu publié : liste filtrable, fiche avec relecture, sans données internes', async () => {
    const liste = await anonyme().get('/api/public/contenus?statut=publie&theme=paludisme&type=capsule');
    expect(liste.body.total).toBe(1);
    expect(liste.body.elements[0]).toMatchObject({ slug, theme: 'Paludisme', themeId: 'paludisme', duree: 3, source: 'Organisation de test' });
    expect((await anonyme().get('/api/public/contenus?q=moustiquaire')).body.total).toBe(1);
    expect((await anonyme().get('/api/public/contenus?theme=vbg')).body.total).toBe(0);
    expect((await anonyme().get('/api/public/contenus?theme=inconnu')).status).toBe(400);
    const fiche = await anonyme().get(`/api/public/contenus/${slug}`);
    expect(fiche.body).toMatchObject({ relecture: { par: 'Relecteur Santé (test)', fonction: 'Médecin (test)' }, diapositives: [{ titre: 'Dormir sous moustiquaire' }], motsCles: ['moustiquaire', 'fièvre'] });
    for (const k of ['auteurId', 'relecteurId', 'noteModeration', 'moderateur@']) expect(JSON.stringify(fiche.body)).not.toContain(k);
  });

  it('modifier un contenu publié le retire du public jusqu’à une nouvelle relecture', async () => {
    const mod = await connecte('moderateur@care4all.test');
    expect((await mod.put(`/api/redaction/contenus/${id}`, { ...capsule, titre: 'Paludisme : version modifiée' })).status).toBe(200);
    expect((await anonyme().get(`/api/public/contenus/${slug}`)).status).toBe(404);
  });
});

describe('Recherche unifiée (préparation Sira)', () => {
  it('résultats typés avec identifiants stables et liens PWA, uniquement publics', async () => {
    const r = await anonyme().get('/api/public/recherche?ville=Cotonou');
    expect(r.status).toBe(200);
    const kinds = r.body.map((x: { kind: string }) => x.kind);
    expect(kinds).toContain('organisation');
    expect(kinds).toContain('campagne');
    expect(r.body.find((x: { kind: string }) => x.kind === 'organisation').lien).toBe('/app/annuaire?fiche=test-ong-lumiere-communautaire');
    expect(JSON.stringify(r.body)).not.toContain('horizon-sante');
    expect((await anonyme().get('/api/public/recherche?types=hopital')).status).toBe(400);
  });
});
