/**
 * Communauté (questions / réponses sous pseudonyme, signalements, masquage automatique) et outils d'administration
 * associés (modération de la Communauté, fiches de référence, relecture des contenus « phase de test »).
 * Vraie application NestJS + base de TEST (schéma isolé `care4all_test`).
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { contientCoordonnees } from '../src/communaute/communaute.controller';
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
type Navigateur = ReturnType<typeof navigateur>;
async function connecte(email: string) {
  const n = navigateur();
  expect((await n.post('/api/auth/connexion', { email, motDePasse: MOT_DE_PASSE })).status).toBe(200);
  return n;
}
/** Crée un citoyen supplémentaire (vrai parcours d'inscription) et le connecte. */
async function nouveauMembre(suffixe: string) {
  const email = `membre.${suffixe}@care4all.test`;
  const r = await navigateur().post('/api/auth/inscription', { prenom: 'Membre', nom: suffixe, email, motDePasse: MOT_DE_PASSE, consentements: { conditions: true, confidentialite: true } });
  expect(r.status).toBe(201);
  const n = await connecte(email);
  expect((await n.put('/api/moi/pseudonyme', { pseudonyme: `membre_${suffixe}` })).status).toBe(200);
  return n;
}
const anonyme = () => request(app.getHttpServer());

let citoyen: Navigateur;
let expert: Navigateur;
let moderateur: Navigateur;
let questionId: string;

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
  citoyen = await connecte('citoyen@care4all.test');
  expert = await connecte('expert@care4all.test');
  moderateur = await connecte('moderateur@care4all.test');
}, 90_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('Pseudonyme', () => {
  it('obligatoire pour publier ; unique sans tenir compte de la casse ; différent du prénom et du nom', async () => {
    const sans = await citoyen.post('/api/communaute/questions', { theme: 'paludisme', titre: 'Comment éviter le paludisme ?', corps: 'Quels gestes au quotidien pour mes enfants ?' });
    expect(sans.status).toBe(409);
    expect(sans.body.code).toBe('PSEUDONYME_REQUIS');

    expect((await citoyen.put('/api/moi/pseudonyme', { pseudonyme: 'ab' })).status).toBe(400);
    expect((await citoyen.put('/api/moi/pseudonyme', { pseudonyme: 'ma@il' })).status).toBe(400);
    // Ni le prénom (« Aïcha », même sans accent) ni un mot du nom (« Citoyenne (test) ») : jamais l'identité civile.
    for (const identite of ['aicha', 'AÏCHA', 'Citoyenne']) {
      const r = await citoyen.put('/api/moi/pseudonyme', { pseudonyme: identite });
      expect(r.status).toBe(400);
      expect(r.body.code).toBe('PSEUDONYME_IDENTIFIANT');
    }
    expect((await citoyen.put('/api/moi/pseudonyme', { pseudonyme: 'Etoile_du_Sud' })).status).toBe(200);
    expect((await citoyen.get('/api/moi/pseudonyme')).body).toEqual({ pseudonyme: 'Etoile_du_Sud' });
    const pris = await expert.put('/api/moi/pseudonyme', { pseudonyme: 'etoile_du_sud' });
    expect(pris.status).toBe(409);
    expect(pris.body.code).toBe('PSEUDONYME_PRIS');
    expect((await expert.put('/api/moi/pseudonyme', { pseudonyme: 'Dr_Prevention' })).status).toBe(200);
    // La base refuse aussi un pseudonyme invalide.
    await expect(prisma.utilisateur.updateMany({ where: { email: 'citoyen@care4all.test' }, data: { pseudonyme: 'x' } })).rejects.toThrow();
  });
});

describe('Questions et réponses', () => {
  it('publication directe ; lecture sans session ; aucune identité civile exposée', async () => {
    const r = await citoyen.post('/api/communaute/questions', { theme: 'paludisme', titre: 'Comment protéger mes enfants du paludisme ?', corps: 'Nous dormons sous moustiquaire mais les enfants ont souvent de la fièvre. Que faire ?' });
    expect(r.status).toBe(201);
    questionId = r.body.id;

    const liste = await anonyme().get('/api/public/communaute/questions?theme=paludisme');
    expect(liste.status).toBe(200);
    expect(liste.body.total).toBe(1);
    expect(liste.body.elements[0]).toMatchObject({ id: questionId, themeId: 'paludisme', auteur: { pseudonyme: 'Etoile_du_Sud' }, nbReponses: 0 });
    expect(liste.body.elements[0].estAuteur).toBeUndefined();
    const brut = JSON.stringify(liste.body);
    for (const interdit of ['citoyen@care4all.test', 'motDePasse', 'auteurId', 'email', 'prenom']) expect(brut).not.toContain(interdit);

    const mienne = await citoyen.get('/api/public/communaute/questions');
    expect(mienne.body.elements[0].estAuteur).toBe(true);
  });

  it('refuse téléphone, e-mail et lien ; autorise les numéros courts d’aide', async () => {
    expect(contientCoordonnees('Appelez-moi au 97 12 34 56')).toBe(true);
    expect(contientCoordonnees('écris à moi@exemple.com')).toBe(true);
    expect(contientCoordonnees('va sur www.site-douteux.com')).toBe(true);
    expect(contientCoordonnees('Appelez le 114 ou le 1014, c’est gratuit')).toBe(false);
    const r = await citoyen.post('/api/communaute/questions', { theme: 'vbg', titre: 'Besoin de parler à quelqu’un', corps: 'Contactez-moi au +229 01 97 12 34 56 svp' });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('COORDONNEES_INTERDITES');
  });

  it('valide le thème et les longueurs ; session exigée pour publier', async () => {
    expect((await citoyen.post('/api/communaute/questions', { theme: 'inconnu', titre: 'Titre assez long', corps: 'Corps assez long pour passer' })).status).toBe(400);
    expect((await citoyen.post('/api/communaute/questions', { theme: 'vbg', titre: 'Court', corps: 'Corps assez long pour passer' })).status).toBe(400);
    expect((await anonyme().post('/api/communaute/questions').set('Origin', ORIGINE).send({ theme: 'vbg', titre: 'Titre assez long', corps: 'Corps assez long' })).status).toBe(401);
  });

  it('la réponse d’un professionnel vérifié porte un badge et passe en premier', async () => {
    const membre = await nouveauMembre('rep1');
    expect((await membre.post(`/api/communaute/questions/${questionId}/reponses`, { corps: 'Chez nous, on consulte dès la fièvre.' })).status).toBe(201);
    // L'expert du seed est membre d'une organisation « expert » approuvée.
    expect((await expert.post(`/api/communaute/questions/${questionId}/reponses`, { corps: 'Toute fièvre doit faire penser au paludisme : faites un test rapide au centre de santé.' })).status).toBe(201);

    const q = await anonyme().get(`/api/public/communaute/questions/${questionId}`);
    expect(q.status).toBe(200);
    expect(q.body.nbReponses).toBe(2);
    expect(q.body.reponduParProfessionnel).toBe(true);
    expect(q.body.reponses[0].auteur).toMatchObject({ pseudonyme: 'Dr_Prevention', badge: { type: 'expert' } });
    expect(q.body.reponses[1].auteur.badge).toBeUndefined();
  });
});

describe('Signalements et modération', () => {
  it('un signalement par personne ; jamais sur son propre message ; masquage automatique à 3 signalements', async () => {
    expect((await citoyen.post(`/api/communaute/questions/${questionId}/signalement`, { motif: 'harcelement' })).body.code).toBe('SIGNALEMENT_PROPRE_MESSAGE');
    const s1 = await nouveauMembre('sig1');
    expect((await s1.post(`/api/communaute/questions/${questionId}/signalement`, { motif: 'information_dangereuse' })).body).toEqual({ recu: true, masque: false });
    expect((await s1.post(`/api/communaute/questions/${questionId}/signalement`, { motif: 'information_dangereuse' })).body).toEqual({ recu: true, masque: false }); // ne compte pas deux fois
    expect((await (await nouveauMembre('sig2')).post(`/api/communaute/questions/${questionId}/signalement`, { motif: 'autre' })).body.masque).toBe(false);
    expect((await (await nouveauMembre('sig3')).post(`/api/communaute/questions/${questionId}/signalement`, { motif: 'harcelement', detail: 'Ton agressif' })).body.masque).toBe(true);

    expect((await anonyme().get(`/api/public/communaute/questions/${questionId}`)).status).toBe(404);
    expect((await anonyme().get('/api/public/communaute/questions')).body.total).toBe(0);
  });

  it('modération : réservée aux modérateurs ; voit le pseudonyme et les motifs ; rétablit et clôt les signalements', async () => {
    expect((await citoyen.get('/api/moderation/communaute')).status).toBe(403);
    const liste = await moderateur.get('/api/moderation/communaute');
    expect(liste.status).toBe(200);
    const q = liste.body.questions.find((m: { id: string }) => m.id === questionId);
    expect(q).toMatchObject({ statut: 'masque', masqueAutomatiquement: true, pseudonyme: 'Etoile_du_Sud' });
    expect(q.signalements).toHaveLength(3);
    expect(JSON.stringify(liste.body)).not.toContain('citoyen@care4all.test');

    expect((await moderateur.patch(`/api/moderation/communaute/questions/${questionId}`, { statut: 'publie', note: 'Question légitime' })).status).toBe(200);
    expect((await anonyme().get(`/api/public/communaute/questions/${questionId}`)).status).toBe(200);
    expect((await moderateur.get('/api/moderation/communaute')).body.questions.find((m: { id: string }) => m.id === questionId)).toBeUndefined();
  });

  it('l’auteur peut supprimer son message ; personne d’autre', async () => {
    const r = await citoyen.post('/api/communaute/questions', { theme: 'sante-mentale', titre: 'Question à supprimer ensuite', corps: 'Je vais retirer cette question.' });
    expect((await expert.delete(`/api/communaute/questions/${r.body.id}`)).status).toBe(404);
    expect((await citoyen.delete(`/api/communaute/questions/${r.body.id}`)).status).toBe(204);
    expect((await anonyme().get(`/api/public/communaute/questions/${r.body.id}`)).status).toBe(404);
  });
});

describe('Administration : références publiques et contenus « phase de test »', () => {
  it('le modérateur publie ou retire une fiche de référence ; une fiche Studio n’est pas concernée', async () => {
    const ref = await prisma.organisation.create({
      data: {
        slug: 'ref-admin', nom: 'Référence admin', type: 'structure', statutVerification: 'brouillon', origineProfil: 'reference_publique',
        statutRevendication: 'non_revendique', statutEditorial: 'a_verifier', sourceUrl: 'https://www.who.int/fr', sourceVerifieeLe: new Date(),
      },
    });
    expect((await citoyen.patch(`/api/moderation/references/${ref.id}`, { statutEditorial: 'publie' })).status).toBe(403);
    expect((await moderateur.get('/api/moderation/references')).body.map((r: { slug: string }) => r.slug)).toContain('ref-admin');
    expect((await moderateur.patch(`/api/moderation/references/${ref.id}`, { statutEditorial: 'publie' })).status).toBe(200);
    expect((await prisma.organisation.findUniqueOrThrow({ where: { id: ref.id } })).statutEditorial).toBe('publie');
    const studio = await prisma.organisation.findFirstOrThrow({ where: { origineProfil: 'studio' } });
    expect((await moderateur.patch(`/api/moderation/references/${studio.id}`, { statutEditorial: 'retire' })).status).toBe(404);
  });

  it('relecture d’un contenu « phase de test » : validé = relu sans dépublier ; corrections = retiré du public', async () => {
    const base = { type: 'article' as const, theme: 'paludisme', resume: 'Résumé', corps: { sections: [{ titre: 'A', paragraphes: ['B'] }] }, dureeMinutes: 3, sources: [{ titre: 'OMS', editeur: 'OMS', url: 'https://www.who.int/fr' }], statut: 'publie' as const, publieLe: new Date(), phaseTest: true };
    const a = await prisma.contenu.create({ data: { ...base, slug: 'phase-test-a', titre: 'Phase test A' } });
    const b = await prisma.contenu.create({ data: { ...base, slug: 'phase-test-b', titre: 'Phase test B' } });
    const relecteur = await connecte('relecteur@care4all.test');
    expect((await moderateur.post(`/api/redaction/contenus/${a.id}/relecture`, { fonction: 'Médecin', avis: 'valide' })).status).toBe(403);

    expect((await relecteur.post(`/api/redaction/contenus/${a.id}/relecture`, { fonction: 'Médecin généraliste', avis: 'valide' })).status).toBe(200);
    const pa = await anonyme().get('/api/public/contenus/phase-test-a');
    expect(pa.status).toBe(200);
    expect(pa.body.phaseTest).toBeUndefined();
    expect(pa.body.relecture).toMatchObject({ fonction: 'Médecin généraliste' });

    expect((await relecteur.post(`/api/redaction/contenus/${b.id}/relecture`, { fonction: 'Médecin généraliste', avis: 'corrections', note: 'Préciser les doses' })).status).toBe(200);
    expect((await anonyme().get('/api/public/contenus/phase-test-b')).status).toBe(404);
  });
});
