/**
 * Candidatures Studio et e-mails transactionnels.
 * Vraie application NestJS + base de TEST (schéma isolé `care4all_test`).
 * Envoi d'e-mails en mode « journal » : les messages restent en mémoire, ce qui permet de suivre les liens reçus.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { chargerConfiguration, CONFIGURATION } from '../src/config/configuration';
import { configurerApp } from '../src/configurer-app';
import { EmailService } from '../src/email/email.service';
import { avecDelaisDeConnexion } from '../src/prisma/delais';
import { semer } from '../prisma/seed';
import { schemaDeTest, sqlViderTest } from './base-test';

jest.setTimeout(90_000);

const MOT_DE_PASSE = 'Motdepasse-e2e-1';
const ORIGINE = 'http://localhost:5173';
const PDF = Buffer.from('%PDF-1.4\n% justificatif de test\n');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
let app: INestApplication;
let prisma: PrismaClient;
let emails: EmailService;

const agent = () => request.agent(app.getHttpServer());
const post = (a = agent()) => (url: string, corps: object) => a.post(url).set('Origin', ORIGINE).send(corps);
/** Dernier lien reçu par e-mail pour une adresse, d'après le message consigné. */
const dernierLien = (email: string, chemin: string) => {
  const m = [...emails.envoyes].reverse().find((x) => x.a === email && x.texte.includes(chemin));
  const lien = m?.texte.match(/https?:\/\/\S+/)?.[0];
  return lien ? new URL(lien) : undefined;
};

function candidature(champs: Record<string, string> = {}, fichiers: { nom: string; contenu: Buffer; type?: string }[] = [{ nom: 'récépissé.pdf', contenu: PDF }]) {
  const r = agent().post('/api/studio/candidatures').set('Origin', ORIGINE);
  const valeurs: Record<string, string> = {
    profil: 'ong', nom: 'Awa Responsable', email: 'awa@ong-candidate.example', motDePasse: 'Candidature-2026',
    organisation: 'ONG Candidate (fictive)', fonction: 'Coordinatrice', ville: 'Cotonou', numero: 'REC-2026-001',
    conditions: 'true', confidentialite: 'true', exactitude: 'true', examen: 'true', ...champs,
  };
  for (const [k, v] of Object.entries(valeurs)) if (v !== '') r.field(k, v);
  for (const f of fichiers) r.attach('justificatifs', f.contenu, { filename: f.nom, contentType: f.type ?? 'application/pdf' });
  return r;
}

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests e2e : NODE_ENV=test requis (api/.env.test).');
  const schema = schemaDeTest(process.env.DATABASE_URL);
  prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  await prisma.$executeRawUnsafe(sqlViderTest(schema));
  await semer(prisma, MOT_DE_PASSE);
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIGURATION)
    .useValue({ ...chargerConfiguration(), email: { smtpUrl: 'journal', expediteur: 'Care4All <test@care4all.test>' }, urlApplication: ORIGINE })
    .compile();
  app = module.createNestApplication({ bodyParser: false });
  configurerApp(app);
  await app.init();
  emails = app.get(EmailService);
}, 90_000);

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
});

describe('Candidature Studio', () => {
  it('crée en une fois le compte, l’organisation « soumise », l’adhésion propriétaire et les justificatifs privés', async () => {
    const r = await candidature({}, [{ nom: 'récépissé.pdf', contenu: PDF }, { nom: 'statuts.png', contenu: PNG, type: 'image/png' }]);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ statut: 'soumis', emailVerificationEnvoye: true });
    const org = await prisma.organisation.findUniqueOrThrow({ where: { id: r.body.organisationId }, include: { adhesions: { include: { utilisateur: true } }, justificatifs: true } });
    expect(org).toMatchObject({ nom: 'ONG Candidate (fictive)', type: 'ong', statutVerification: 'soumis' });
    expect(org.dossierCandidature).toMatchObject({ responsable: 'Awa Responsable', fonction: 'Coordinatrice', ville: 'Cotonou', numero: 'REC-2026-001' });
    expect(org.adhesions).toHaveLength(1);
    expect(org.adhesions[0]).toMatchObject({ role: 'proprietaire', utilisateur: { email: 'awa@ong-candidate.example', prenom: 'Awa', nom: 'Responsable', emailVerifie: false } });
    expect(org.adhesions[0].utilisateur.motDePasseHash).not.toContain('Candidature-2026');
    expect(org.justificatifs.map((j) => [j.nomFichier, j.typeMime, j.taille])).toEqual(
      expect.arrayContaining([['récépissé.pdf', 'application/pdf', PDF.length], ['statuts.png', 'image/png', PNG.length]]),
    );
    // E-mails réellement remis : confirmation d'adresse + accusé de réception
    expect(emails.envoyes.filter((m) => m.a === 'awa@ong-candidate.example').map((m) => m.sujet)).toEqual([
      'Confirmez votre adresse e-mail — Care4All',
      'Candidature Care4All Studio reçue',
    ]);
  });

  it('rien de la candidature n’est public', async () => {
    const annuaire = await request(app.getHttpServer()).get('/api/public/annuaire?q=Candidate');
    expect(annuaire.body.total).toBe(0);
    expect(JSON.stringify(annuaire.body)).not.toContain('REC-2026-001');
  });

  it('le candidat se connecte mais n’a pas d’accès Studio avant approbation', async () => {
    const a = agent();
    // L'adresse doit d'abord être confirmée si la configuration l'exige : on suit le lien reçu.
    const lien = dernierLien('awa@ong-candidate.example', '/app/verifier-email');
    expect(lien).toBeDefined();
    expect((await post()('/api/auth/email/verification', { jeton: lien!.searchParams.get('jeton') })).status).toBe(204);
    expect((await post(a)('/api/auth/connexion', { email: 'awa@ong-candidate.example', motDePasse: 'Candidature-2026' })).status).toBe(200);
    const studio = await a.get('/api/studio/moi');
    expect(studio.body.organisation.statutVerification).toBe('soumis');
    const page = await a.put(`/api/studio/organisations/${studio.body.organisation.id}/page`).set('Origin', ORIGINE).send({});
    expect(page.status).toBe(403);
  });

  it('fichier déguisé (contenu non PDF/JPEG/PNG) : refusé, rien n’est créé', async () => {
    const r = await candidature({ email: 'deguise@ong.example' }, [{ nom: 'programme.pdf', contenu: Buffer.from('MZ\x90\x00 exécutable') }]);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('FICHIER_REFUSE');
    expect(await prisma.utilisateur.count({ where: { email: 'deguise@ong.example' } })).toBe(0);
  });

  it('sans justificatif, sans engagement ou avec un mot de passe faible : refusé', async () => {
    expect((await candidature({ email: 'a1@ong.example' }, [])).body.code).toBe('JUSTIFICATIF_MANQUANT');
    expect((await candidature({ email: 'a2@ong.example', examen: '' })).status).toBe(400);
    expect((await candidature({ email: 'a3@ong.example', motDePasse: 'motdepasse' })).status).toBe(400);
    expect(await prisma.utilisateur.count({ where: { email: { in: ['a1@ong.example', 'a2@ong.example', 'a3@ong.example'] } } })).toBe(0);
  });

  it('adresse déjà utilisée : 409, aucune organisation créée', async () => {
    const avant = await prisma.organisation.count();
    const r = await candidature({ email: 'citoyen@care4all.test', organisation: 'Doublon' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('EMAIL_DEJA_UTILISE');
    expect(await prisma.organisation.count()).toBe(avant);
  });

  it('modération : dossier, justificatifs et téléchargement en pièce jointe ; refusé aux autres comptes', async () => {
    const mod = agent();
    expect((await post(mod)('/api/auth/connexion', { email: 'moderateur@care4all.test', motDePasse: MOT_DE_PASSE })).status).toBe(200);
    const liste = await mod.get('/api/moderation/organisations?statut=soumis');
    const org = liste.body.find((o: { nom: string }) => o.nom === 'ONG Candidate (fictive)');
    expect(org.dossierCandidature.numero).toBe('REC-2026-001');
    expect(org.adhesions[0].utilisateur.email).toBe('awa@ong-candidate.example');
    const pdf = org.justificatifs.find((j: { typeMime: string }) => j.typeMime === 'application/pdf');
    const t = await mod.get(`/api/moderation/organisations/${org.id}/justificatifs/${pdf.id}`).buffer(true);
    expect(t.status).toBe(200);
    expect(t.headers['content-disposition']).toMatch(/^attachment;/);
    expect(t.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(t.body).equals(PDF)).toBe(true);

    const citoyen = agent();
    await post(citoyen)('/api/auth/connexion', { email: 'citoyen@care4all.test', motDePasse: MOT_DE_PASSE });
    expect((await citoyen.get(`/api/moderation/organisations/${org.id}/justificatifs/${pdf.id}`)).status).toBe(403);
  });
});

describe('E-mails : confirmation d’adresse et réinitialisation', () => {
  it('création de compte : e-mail de confirmation envoyé, lien à usage unique', async () => {
    const r = await post()('/api/auth/inscription', {
      prenom: 'Kossi', nom: 'Test', email: 'kossi@example.org', motDePasse: 'Kossi-2026',
      consentements: { conditions: true, confidentialite: true },
    });
    expect(r.body).toEqual({ emailVerificationEnvoye: true });
    const lien = dernierLien('kossi@example.org', '/app/verifier-email');
    expect(lien?.origin).toBe(ORIGINE);
    const jeton = lien!.searchParams.get('jeton')!;
    expect((await post()('/api/auth/email/verification', { jeton })).status).toBe(204);
    expect((await prisma.utilisateur.findUniqueOrThrow({ where: { email: 'kossi@example.org' } })).emailVerifie).toBe(true);
    const encore = await post()('/api/auth/email/verification', { jeton });
    expect(encore.status).toBe(400);
    expect(encore.body.code).toBe('JETON_INVALIDE');
  });

  it('renvoi du lien : même réponse que le compte existe ou non', async () => {
    const a = await post()('/api/auth/email/verification/renvoi', { email: 'awa@ong-candidate.example' });
    const b = await post()('/api/auth/email/verification/renvoi', { email: 'personne@example.org' });
    expect([a.status, b.status]).toEqual([202, 202]);
    expect(a.body).toEqual({ emailEnvoye: true });
    expect(b.body).toEqual(a.body);
  });

  it('mot de passe oublié : e-mail envoyé, le lien permet de changer le mot de passe', async () => {
    const r = await post()('/api/auth/mot-de-passe/oubli', { email: 'kossi@example.org' });
    expect(r.body).toEqual({ emailEnvoye: true });
    const lien = dernierLien('kossi@example.org', '/app/mot-de-passe-oublie');
    expect((await post()('/api/auth/mot-de-passe/reinitialisation', { jeton: lien!.searchParams.get('jeton'), motDePasse: 'Nouveau-2026' })).status).toBe(204);
    expect((await post()('/api/auth/connexion', { email: 'kossi@example.org', motDePasse: 'Nouveau-2026' })).status).toBe(200);
    // Adresse inconnue : même réponse, aucun e-mail
    const avant = emails.envoyes.length;
    expect((await post()('/api/auth/mot-de-passe/oubli', { email: 'inconnu@example.org' })).body).toEqual({ emailEnvoye: true });
    expect(emails.envoyes.length).toBe(avant);
  });
});
