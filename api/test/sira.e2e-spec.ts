/**
 * Passerelle Sira : vraie application NestJS + base de TEST, face à un faux serveur Sira local qui suit la
 * documentation OpenAPI de l'équipe IA (aucun appel réseau externe pendant les tests).
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { createServer, IncomingMessage, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApp } from '../src/configurer-app';
import { avecDelaisDeConnexion } from '../src/prisma/delais';
import { semer } from '../prisma/seed';
import { schemaDeTest, sqlViderTest } from './base-test';

jest.setTimeout(90_000);

const MOT_DE_PASSE = 'Motdepasse-e2e-1';
const ORIGINE = 'http://localhost:5173';
const CLE = 'cle-de-test-sira';

/* ------------------------------------------------------------------ Faux serveur Sira */

interface Requete {
  methode: string;
  chemin: string;
  cle?: string;
  type?: string;
  corps: string;
}
const recues: Requete[] = [];
const jobs = new Map<string, { appels: number; resultat: object | null; erreur?: boolean }>();
let compteur = 0;
let fauxSira: Server;

const reponseSira = (sessionId: string, extra: object = {}) => ({
  session_id: sessionId,
  reply: 'Le paludisme se transmet par la piqûre de moustique. Dormez sous une moustiquaire imprégnée.',
  reply_language: 'fr',
  intent: 'health_info',
  emergency: false,
  referrals: [
    { kind: 'facility', id: 'f-1', name: 'Centre de santé Akpakpa (démo)', city: 'Cotonou', country: 'BJ', phone: '+229 00 00 00 00', hours: '8h-17h', languages: ['fr', 'fon'], teleconsultation: false, facility_type: 'CS', demo: true, url: 'javascript:alert(1)' },
  ],
  sources: [{ id: 'paludisme', title: 'Fiche Paludisme', section: 'Prévention', references: ['OMS'] }],
  audio: null,
  transcript: null,
  transcript_translation: null,
  disclaimer: 'Sira ne remplace pas un avis médical.',
  warnings: [],
  latency_ms: 1200,
  ...extra,
});

let hebergementArrete = false;

function lire(req: IncomingMessage): Promise<string> {
  return new Promise((ok) => {
    const morceaux: Buffer[] = [];
    req.on('data', (c: Buffer) => morceaux.push(c));
    req.on('end', () => ok(Buffer.concat(morceaux).toString('utf8')));
  });
}

beforeAll(async () => {
  fauxSira = createServer(async (req, res) => {
    const corps = await lire(req);
    const chemin = (req.url ?? '').split('?')[0];
    recues.push({ methode: req.method ?? '', chemin, cle: req.headers['x-api-key'] as string | undefined, type: req.headers['content-type'], corps });
    const json = (statut: number, d: unknown) => {
      res.writeHead(statut, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(d));
    };
    if (hebergementArrete) {
      // Réponse réelle de l'hébergeur quand le déploiement Sira est désactivé
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('modal-http: workspace is disabled');
    }
    if (chemin === '/ready') return json(200, { status: 'warming' });
    if (req.headers['x-api-key'] !== CLE) return json(401, { detail: 'clé invalide' });
    if (chemin === '/v1/warmup') return json(202, { status: 'warming' });
    if (chemin === '/v1/chat/async' || chemin === '/v1/chat/voice/async') {
      const id = `job-${++compteur}`;
      const voix = chemin.includes('voice');
      const erreur = corps.includes('provoquer-erreur');
      jobs.set(id, {
        appels: 0,
        erreur,
        resultat: voix
          ? reponseSira('sess-1', { audio: { language: 'fon', mime_type: 'audio/mpeg', base64: 'AAAA' }, transcript: 'Nɔ ce', transcript_translation: 'Ma mère', reply_language: 'fon' })
          : reponseSira('sess-1', corps.includes('urgence') ? { intent: 'emergency', emergency: true } : {}),
      });
      return json(202, { job_id: id, status: 'pending', poll_url: `/v1/chat/jobs/${id}`, poll_interval_s: 3 });
    }
    const job = chemin.match(/^\/v1\/chat\/jobs\/(.+)$/);
    if (job) {
      const j = jobs.get(job[1]);
      if (!j) return json(404, { detail: 'inconnu' });
      j.appels += 1;
      if (j.appels < 2) return json(200, { job_id: job[1], status: 'pending' });
      if (j.erreur) return json(200, { job_id: job[1], status: 'error', error: { code: 'LLM_TIMEOUT', message: 'détail interne' } });
      return json(200, { job_id: job[1], status: 'done', result: j.resultat });
    }
    const session = chemin.match(/^\/v1\/sessions\/(.+)$/);
    if (session) {
      if (req.method === 'DELETE') {
        res.writeHead(204);
        return res.end();
      }
      return json(200, { id: session[1], messages: [{ role: 'user', content: 'Comment éviter le paludisme ?', at: '2026-12-18T10:00:00Z' }, { role: 'assistant', content: 'Dormez sous une moustiquaire.', at: '2026-12-18T10:00:20Z' }] });
    }
    json(404, { detail: 'route inconnue' });
  });
  await new Promise<void>((ok) => fauxSira.listen(0, '127.0.0.1', () => ok()));
});

/* ------------------------------------------------------------------ Application Care4All */

let app: INestApplication;
let prisma: PrismaClient;

function navigateur() {
  const agent = request.agent(app.getHttpServer());
  return {
    get: (url: string) => agent.get(url),
    post: (url: string, corps?: object) => agent.post(url).set('Origin', ORIGINE).send(corps ?? {}),
    voix: (url: string, champs: Record<string, string>, audio?: { contenu: Buffer; type: string }) => {
      const r = agent.post(url).set('Origin', ORIGINE);
      for (const [k, v] of Object.entries(champs)) r.field(k, v);
      return audio ? r.attach('audio', audio.contenu, { filename: 'note.webm', contentType: audio.type }) : r;
    },
    delete: (url: string) => agent.delete(url).set('Origin', ORIGINE),
  };
}
type Navigateur = ReturnType<typeof navigateur>;
async function connecte(email: string) {
  const n = navigateur();
  expect((await n.post('/api/auth/connexion', { email, motDePasse: MOT_DE_PASSE })).status).toBe(200);
  return n;
}
async function attendre(n: Navigateur, tache: string) {
  for (let i = 0; i < 10; i++) {
    const r = await n.get(`/api/sira/taches/${tache}`);
    expect(r.status).toBe(200);
    if (r.body.statut !== 'en_cours') return r.body;
  }
  throw new Error('tâche jamais terminée');
}

let citoyen: Navigateur;
let autre: Navigateur;

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  process.env.SIRA_API_URL = `http://127.0.0.1:${(fauxSira.address() as AddressInfo).port}`;
  process.env.SIRA_API_KEY = CLE;
  const schema = schemaDeTest(process.env.DATABASE_URL);
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, MOT_DE_PASSE);
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
  citoyen = await connecte('citoyen@care4all.test');
  autre = await connecte('expert@care4all.test');
}, 90_000);

afterAll(async () => {
  // Les autres suites (même processus) testent Sira non configurée
  delete process.env.SIRA_API_URL;
  delete process.env.SIRA_API_KEY;
  await app?.close();
  await prisma?.$disconnect();
  await new Promise((ok) => fauxSira?.close(ok));
});

describe('Sira connectée (passerelle NestJS → API Sira)', () => {
  it('session exigée sur toutes les routes', async () => {
    const n = navigateur();
    for (const r of [await n.get('/api/sira/etat'), await n.post('/api/sira/messages', { message: 'bonjour' }), await n.get('/api/sira/conversation')]) {
      expect(r.status).toBe(401);
    }
  });

  it('état « reveil » (warming) n’est pas une panne ; le réveil part avec la clé de service', async () => {
    expect((await citoyen.get('/api/sira/etat')).body).toEqual({ etat: 'reveil' });
    expect((await citoyen.post('/api/sira/reveil')).status).toBe(202);
    await new Promise((ok) => setTimeout(ok, 100));
    expect(recues.find((r) => r.chemin === '/v1/warmup')?.cle).toBe(CLE);
  });

  it('question écrite : tâche asynchrone, puis réponse traduite pour l’application (sources, orientations « démo »)', async () => {
    const r = await citoyen.post('/api/sira/messages', { message: 'Comment éviter le paludisme ?', ville: 'Cotonou', pays: 'BJ' });
    expect(r.status).toBe(202);
    expect(r.body).toEqual({ tache: expect.any(String), intervalleSecondes: 3 });

    const envoi = JSON.parse(recues.filter((x) => x.chemin === '/v1/chat/async').at(-1)!.corps);
    expect(envoi).toMatchObject({ message: 'Comment éviter le paludisme ?', channel: 'pwa', response_mode: 'text', country: 'BJ', location: 'Cotonou', session_id: null });
    // Identifiant pseudonymisé : ni l'identifiant Care4All, ni l'e-mail ne partent chez Sira
    expect(envoi.user_id).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(envoi)).not.toContain('citoyen@care4all.test');

    const suivi = await attendre(citoyen, r.body.tache);
    expect(suivi.statut).toBe('terminee');
    expect(suivi.reponse).toMatchObject({
      reponse: expect.stringContaining('moustiquaire'),
      intention: 'health_info',
      urgence: false,
      sources: [{ id: 'paludisme', titre: 'Fiche Paludisme', section: 'Prévention', references: ['OMS'] }],
      avertissement: 'Sira ne remplace pas un avis médical.',
    });
    expect(suivi.reponse.orientations[0]).toMatchObject({ type: 'structure', nom: 'Centre de santé Akpakpa (démo)', demo: true, langues: ['fr', 'fon'] });
    // Lien non http(s) écarté
    expect(suivi.reponse.orientations[0].lien).toBeUndefined();
  });

  it('la conversation continue dans la même session Sira, et l’historique est lisible', async () => {
    const r = await citoyen.post('/api/sira/messages', { message: 'Et pour les enfants ?' });
    expect(JSON.parse(recues.filter((x) => x.chemin === '/v1/chat/async').at(-1)!.corps).session_id).toBe('sess-1');
    await attendre(citoyen, r.body.tache);
    const h = await citoyen.get('/api/sira/conversation');
    expect(h.body).toEqual([
      { role: 'utilisateur', texte: 'Comment éviter le paludisme ?', le: '2026-12-18T10:00:00Z' },
      { role: 'sira', texte: 'Dormez sous une moustiquaire.', le: '2026-12-18T10:00:20Z' },
    ]);
  });

  it('une personne ne peut pas lire la réponse d’une autre', async () => {
    const r = await citoyen.post('/api/sira/messages', { message: 'Question privée' });
    const vol = await autre.get(`/api/sira/taches/${r.body.tache}`);
    expect(vol.status).toBe(404);
    expect(JSON.stringify(vol.body)).not.toContain('moustiquaire');
    expect((await autre.get('/api/sira/conversation')).body).toEqual([]);
  });

  it('urgence signalée ; erreur de Sira annoncée sans détail interne', async () => {
    const u = await citoyen.post('/api/sira/messages', { message: 'urgence : mon enfant ne respire plus' });
    expect((await attendre(citoyen, u.body.tache)).reponse.urgence).toBe(true);
    const e = await citoyen.post('/api/sira/messages', { message: 'provoquer-erreur' });
    const suivi = await attendre(citoyen, e.body.tache);
    expect(suivi.statut).toBe('erreur');
    expect(JSON.stringify(suivi)).not.toMatch(/LLM_TIMEOUT|détail interne/);
  });

  it('note vocale en fon : transmise en multipart, réponse écrite + audio + transcription', async () => {
    const r = await citoyen.voix('/api/sira/voix', { langue: 'fon' }, { contenu: Buffer.from('son-opus'), type: 'audio/webm' });
    expect(r.status).toBe(202);
    const envoi = recues.filter((x) => x.chemin === '/v1/chat/voice/async').at(-1)!;
    expect(envoi.type).toMatch(/^multipart\/form-data/);
    expect(envoi.corps).toContain('name="language"');
    expect(envoi.corps).toContain('fon');
    expect(envoi.corps).toContain('son-opus');
    const suivi = await attendre(citoyen, r.body.tache);
    expect(suivi.reponse).toMatchObject({ langue: 'fon', transcription: 'Nɔ ce', transcriptionFr: 'Ma mère', audio: { type: 'audio/mpeg', base64: 'AAAA' } });
  });

  it('note vocale en français : texte seul demandé (la voix française de Sira est masculine), audio en fon', async () => {
    const mode = () => /name="response_mode"\r\n\r\n(\w+)/.exec(recues.filter((x) => x.chemin === '/v1/chat/voice/async').at(-1)!.corps)?.[1];
    await citoyen.voix('/api/sira/voix', { langue: 'fr' }, { contenu: Buffer.from('son'), type: 'audio/webm' });
    expect(mode()).toBe('text');
    await citoyen.voix('/api/sira/voix', { langue: 'fon' }, { contenu: Buffer.from('son'), type: 'audio/webm' });
    expect(mode()).toBe('both');
  });

  it('note vocale : refusée sans fichier, hors format ou dans une langue inconnue', async () => {
    expect((await citoyen.voix('/api/sira/voix', { langue: 'fr' })).body.code).toBe('AUDIO_REQUIS');
    expect((await citoyen.voix('/api/sira/voix', { langue: 'fr' }, { contenu: Buffer.from('x'), type: 'text/html' })).body.code).toBe('AUDIO_FORMAT');
    expect((await citoyen.voix('/api/sira/voix', { langue: 'yoruba' }, { contenu: Buffer.from('x'), type: 'audio/webm' })).status).toBe(400);
  });

  it('texte : fon et éwé refusés à l’écrit (note vocale uniquement), message vide refusé', async () => {
    expect((await citoyen.post('/api/sira/messages', { message: 'Bonjour', langue: 'fon' })).status).toBe(400);
    expect((await citoyen.post('/api/sira/messages', { message: '   ' })).status).toBe(400);
  });

  it('effacement : la conversation est supprimée chez Sira et repart de zéro', async () => {
    expect((await citoyen.delete('/api/sira/conversation')).status).toBe(204);
    expect(recues.some((x) => x.methode === 'DELETE' && x.chemin === '/v1/sessions/sess-1')).toBe(true);
    expect((await citoyen.get('/api/sira/conversation')).body).toEqual([]);
    await citoyen.post('/api/sira/messages', { message: 'Nouvelle question' });
    expect(JSON.parse(recues.filter((x) => x.chemin === '/v1/chat/async').at(-1)!.corps).session_id).toBeNull();
  });

  it('hébergement de Sira arrêté : état « panne » et envoi refusé clairement (aucune tâche fantôme)', async () => {
    hebergementArrete = true;
    try {
      expect((await citoyen.get('/api/sira/etat')).body.etat).toBe('panne');
      const r = await citoyen.post('/api/sira/messages', { message: 'Bonjour' });
      expect(r.status).toBe(502);
      expect(r.body.code).toBe('SIRA_INJOIGNABLE');
    } finally {
      hebergementArrete = false;
    }
  });

  it('la clé de service n’apparaît jamais dans les réponses de l’API Care4All', async () => {
    const corps = JSON.stringify([(await citoyen.get('/api/sira/etat')).body, (await citoyen.get('/api/sira/conversation')).body]);
    expect(corps).not.toContain(CLE);
  });
});
