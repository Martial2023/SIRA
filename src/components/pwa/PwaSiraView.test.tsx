import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PwaSiraView } from './PwaSiraView';
import type { ReponseSira, SuiviTacheSira } from '../../api/contrats-sira';
import { ApiError } from '../../api/http';

// Sira simulée : aucune requête réseau, aucune réponse inventée par l'écran
const sira = vi.hoisted(() => ({
  etat: vi.fn(),
  reveiller: vi.fn(),
  envoyer: vi.fn(),
  envoyerVoix: vi.fn(),
  suivre: vi.fn(),
  historique: vi.fn(),
  effacer: vi.fn(),
  attendre: vi.fn(),
}));
vi.mock('../../api/sira', () => ({
  siraApi: {
    etat: sira.etat,
    reveiller: sira.reveiller,
    envoyer: sira.envoyer,
    envoyerVoix: sira.envoyerVoix,
    suivre: sira.suivre,
    historique: sira.historique,
    effacer: sira.effacer,
  },
  attendreReponseSira: sira.attendre,
}));

const reponse = (r: Partial<ReponseSira> = {}): ReponseSira => ({
  reponse: 'Le paludisme se transmet par la piqûre de moustique.',
  langue: 'fr',
  intention: 'health_info',
  urgence: false,
  orientations: [],
  sources: [],
  avertissement: 'Sira ne remplace pas un professionnel de santé.',
  alertes: [],
  dureeMs: 1200,
  ...r,
});

const terminee = (r: ReponseSira): SuiviTacheSira => ({ statut: 'terminee', reponse: r });

beforeEach(() => {
  Object.values(sira).forEach((f) => f.mockReset());
  sira.etat.mockResolvedValue({ etat: 'pret' });
  sira.reveiller.mockResolvedValue({ recu: true });
  sira.historique.mockResolvedValue([]);
  sira.envoyer.mockResolvedValue({ tache: 't1', intervalleSecondes: 3 });
  sira.envoyerVoix.mockResolvedValue({ tache: 'v1', intervalleSecondes: 3 });
  sira.attendre.mockResolvedValue(terminee(reponse()));
  sira.effacer.mockResolvedValue(undefined);
});
afterEach(cleanup);

const setup = () => {
  const onOpenTab = vi.fn();
  render(
    <MemoryRouter>
      <PwaSiraView siraPortraitUrl={null} onOpenTab={onOpenTab} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Passer' }));
  return { onOpenTab };
};

const send = (text: string) => {
  fireEvent.change(screen.getByLabelText('Message pour Sira'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /^envoyer$/i }));
};

describe('PwaSiraView — conversation avec Sira', () => {
  it('à l’ouverture : réveille Sira et affiche son état', async () => {
    sira.etat.mockResolvedValue({ etat: 'reveil' });
    setup();
    expect(screen.getByText('Agent de santé Sira de Care4All')).toBeTruthy();
    expect(await screen.findByText('Se réveille (1 à 3 min)')).toBeTruthy();
    expect(sira.reveiller).toHaveBeenCalled();
  });

  it('envoie la question, affiche « Sira réfléchit… » puis la réponse avec ses sources', async () => {
    let finir!: (s: SuiviTacheSira) => void;
    sira.attendre.mockReturnValue(new Promise((r) => (finir = r)));
    setup();
    send('Comment se transmet le paludisme ?');
    expect(await screen.findByText(/Sira réfléchit/)).toBeTruthy();
    expect(sira.envoyer).toHaveBeenCalledWith('Comment se transmet le paludisme ?', { langue: 'fr', ville: undefined });

    finir(terminee(reponse({ sources: [{ id: 'palu', titre: 'Paludisme', section: 'Transmission', references: ['OMS 2024'] }] })));
    expect(await screen.findByText(/piqûre de moustique/)).toBeTruthy();
    expect(screen.getByText(/Paludisme — Transmission \(OMS 2024\)/)).toBeTruthy();
    expect(screen.getByText(/ne remplace pas un professionnel/)).toBeTruthy();
    expect(screen.queryByText(/Sira réfléchit/)).toBeNull();
  });

  it('signale clairement les orientations de démonstration et ne rend pas leur numéro cliquable', async () => {
    sira.attendre.mockResolvedValue(
      terminee(
        reponse({
          orientations: [
            { type: 'structure', id: 's1', nom: 'Centre de santé Akpakpa (démo)', ville: 'Cotonou', telephone: '+229 00 00 00 00', langues: ['fr', 'fon'], demo: true },
          ],
        }),
      ),
    );
    setup();
    send('Où me faire dépister ?');
    expect(await screen.findByText('Exemple fictif (démo)')).toBeTruthy();
    expect(screen.getByText(/annuaire de démonstration de Sira/)).toBeTruthy();
    expect(screen.getByText(/\(fictif\)/)).toBeTruthy();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it('urgence : bannière qui mène à Aide & Protection, sans numéro non vérifié', async () => {
    sira.attendre.mockResolvedValue(terminee(reponse({ urgence: true, intention: 'emergency', reponse: 'Allez immédiatement au centre de santé.' })));
    const { onOpenTab } = setup();
    send('Je saigne beaucoup');
    expect(await screen.findByText('Situation urgente')).toBeTruthy();
    expect(screen.queryByText(/\b11[28]\b/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir Aide & Protection' }));
    expect(onOpenTab).toHaveBeenCalledWith('protection');
  });

  it('Sira non connectée : le dit honnêtement, sans réponse inventée', async () => {
    sira.envoyer.mockRejectedValue(new ApiError(503, 'Sira non connectée', { code: 'SIRA_NON_CONNECTE' }));
    setup();
    send('Bonjour');
    expect(await screen.findByText(/votre message n’a été ni envoyé ni enregistré/)).toBeTruthy();
    expect(screen.getByText('Pas encore connectée')).toBeTruthy();
    expect(sira.attendre).not.toHaveBeenCalled();
  });

  it('erreur de Sira pendant le traitement : message clair', async () => {
    sira.attendre.mockResolvedValue({ statut: 'erreur', message: 'Sira n’a pas pu répondre. Réessayez.' });
    setup();
    send('Bonjour');
    expect(await screen.findByText('Sira n’a pas pu répondre. Réessayez.')).toBeTruthy();
  });

  it('trop de messages (429) : demande de patienter', async () => {
    sira.envoyer.mockRejectedValue(new ApiError(429, 'Too Many Requests'));
    setup();
    send('Bonjour');
    expect(await screen.findByText(/Patientez quelques minutes/)).toBeTruthy();
  });

  it('met en forme le texte de Sira (gras, listes) sans afficher les astérisques', async () => {
    sira.attendre.mockResolvedValue(terminee(reponse({ reponse: 'Conseils :\n1. **Moustiquaire :** chaque nuit.\n*   Consultez si fièvre.' })));
    setup();
    send('Paludisme ?');
    expect((await screen.findByText('Moustiquaire :')).tagName).toBe('STRONG');
    expect(screen.getByText('• Consultez si fièvre.')).toBeTruthy();
    expect(screen.queryByText(/\*\*/)).toBeNull();
  });

  it('n’envoie rien quand le message est vide', () => {
    setup();
    send('   ');
    expect(sira.envoyer).not.toHaveBeenCalled();
  });

  it('reprend la conversation en cours', async () => {
    sira.historique.mockResolvedValue([
      { role: 'utilisateur', texte: 'Question précédente', le: '2026-12-18T10:00:00Z' },
      { role: 'sira', texte: 'Réponse précédente', le: '2026-12-18T10:00:20Z' },
    ]);
    render(
      <MemoryRouter>
        <PwaSiraView siraPortraitUrl={null} onOpenTab={vi.fn()} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Réponse précédente')).toBeTruthy();
    expect(screen.getByText('Question précédente')).toBeTruthy();
  });

  it('« Nouvelle conversation » efface aussi chez Sira après confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle conversation' }));
    await waitFor(() => expect(sira.effacer).toHaveBeenCalled());
    expect(await screen.findByText(/Conversation effacée/)).toBeTruthy();
  });

  it('fon et éwé : saisie écrite désactivée, note vocale proposée', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /Langue :/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Fɔngbè/ }));
    expect((screen.getByLabelText('Message pour Sira') as HTMLInputElement).disabled).toBe(true);
  });

  it('micro indisponible sur un navigateur sans enregistrement audio : bouton désactivé et expliqué', () => {
    setup();
    const mic = screen.getByRole('button', { name: /note vocale/i }) as HTMLButtonElement;
    expect(mic.disabled).toBe(true);
    expect(mic.getAttribute('aria-label')).toMatch(/non disponible sur ce navigateur/);
  });
});

/* ------------------------------------------------------------------ Voix */

class FauxMediaRecorder {
  static isTypeSupported = (t: string) => t === 'audio/webm;codecs=opus';
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(_s: MediaStream, o?: { mimeType?: string }) {
    this.mimeType = o?.mimeType ?? '';
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['son'], { type: this.mimeType }) });
    this.onstop?.();
  }
}

describe('PwaSiraView — voix', () => {
  const arretPiste = vi.fn();
  const getUserMedia = vi.fn();
  const speak = vi.fn();
  const cancel = vi.fn();
  const play = vi.fn();

  beforeEach(() => {
    arretPiste.mockReset();
    getUserMedia.mockReset().mockResolvedValue({ getTracks: () => [{ stop: arretPiste }] });
    speak.mockReset();
    cancel.mockReset();
    play.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('MediaRecorder', FauxMediaRecorder);
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices: () => [{ lang: 'fr-FR', localService: true, name: 'Voix locale' }] });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        voice: unknown = null;
        rate = 1;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal(
      'Audio',
      class {
        constructor(public src: string) {}
        play = play;
      },
    );
    URL.createObjectURL = vi.fn(() => 'blob:note-test');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    cleanup(); // démonter avant de retirer les simulations du navigateur
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
  });

  it('envoie la note vocale à Sira et affiche ce qu’elle a compris, avec sa réponse audio', async () => {
    sira.attendre.mockResolvedValue(
      terminee(reponse({ langue: 'fon', reponse: 'Mɛ ɖé...', transcription: 'Nɛ̌ asiba...', transcriptionFr: 'Comment éviter le paludisme ?', audio: { type: 'audio/mpeg', base64: btoa('mp3') } })),
    );
    setup();
    fireEvent.click(screen.getByRole('button', { name: /Langue :/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Fɔngbè/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Enregistrer une note vocale/ }));
    expect(await screen.findByRole('group', { name: /Enregistrement d’une note vocale/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la note' }));
    await waitFor(() => expect(sira.envoyerVoix).toHaveBeenCalled());
    const [blob, langue] = sira.envoyerVoix.mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(langue).toBe('fon');
    expect(arretPiste).toHaveBeenCalled(); // micro coupé après l'enregistrement

    expect(await screen.findByText(/Sira a compris : « Nɛ̌ asiba... »/)).toBeTruthy();
    expect(screen.getByText(/en français : « Comment éviter le paludisme \? »/)).toBeTruthy();
    expect(screen.getByLabelText('Écouter la réponse de Sira')).toBeTruthy();
  });

  it('annuler une note vocale ne garde rien, n’envoie rien et coupe le micro', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /^Enregistrer une note vocale/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Annuler la note vocale' }));
    await waitFor(() => expect(screen.getByLabelText('Message pour Sira')).toBeTruthy());
    expect(sira.envoyerVoix).not.toHaveBeenCalled();
    expect(arretPiste).toHaveBeenCalled();
  });

  it('micro refusé : message clair, aucun enregistrement', async () => {
    getUserMedia.mockRejectedValue(Object.assign(new Error('refus'), { name: 'NotAllowedError' }));
    setup();
    fireEvent.click(screen.getByRole('button', { name: /^Enregistrer une note vocale/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/accès au micro a été refusé/);
    expect(sira.envoyerVoix).not.toHaveBeenCalled();
  });

  it('« Écouter » lit le message d’accueil avec une voix française de l’appareil', () => {
    setup();
    fireEvent.click(screen.getAllByRole('button', { name: 'Écouter' })[0]);
    expect(speak).toHaveBeenCalled();
    const enonce = speak.mock.calls[0][0] as { text: string; lang: string };
    expect(enonce.lang).toBe('fr-FR');
    expect(enonce.text).toMatch(/je suis Sira/);
    expect(screen.getByRole('button', { name: 'Arrêter la lecture' })).toBeTruthy();
  });

  it('lecture automatique : la réponse texte est lue par l’appareil, la réponse audio de Sira est jouée', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Lire les réponses de Sira à voix haute' }));
    send('Bonjour');
    await waitFor(() => expect(speak.mock.calls.map((c) => (c[0] as { text: string }).text).join(' ')).toMatch(/piqûre de moustique/));

    sira.attendre.mockResolvedValue(terminee(reponse({ audio: { type: 'audio/mpeg', base64: btoa('mp3') } })));
    send('Et en audio ?');
    await waitFor(() => expect(play).toHaveBeenCalled());
  });
});
