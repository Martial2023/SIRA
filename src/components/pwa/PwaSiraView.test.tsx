import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PwaSiraView } from './PwaSiraView';

afterEach(cleanup);

const setup = () => {
  const onConfirm = vi.fn();
  const onOpenTab = vi.fn();
  render(
    <MemoryRouter>
      <PwaSiraView
        siraPortraitUrl={null}
        onConfirmActivityRegistration={onConfirm}
        onOpenTab={onOpenTab}
      />
    </MemoryRouter>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Passer' }));
  return { onConfirm, onOpenTab };
};

const send = (text: string) => {
  fireEvent.change(screen.getByLabelText('Message pour Sira'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /envoyer/i }));
};

describe('PwaSiraView — agent de santé Sira (réponses pas encore actives)', () => {
  it('présente Sira comme l’agent de santé de Care4All', () => {
    setup();
    expect(screen.getByText('Agent de santé Sira de Care4All')).toBeTruthy();
  });

  // Cas qui produisaient auparavant une réponse inadaptée via le routage par mots-clés
  it.each([
    'Je subis une sextorsion à Cotonou',
    'Je suis en dépression',
    'J’ai besoin d’une aide médicale urgente',
    'Où donner mon sang ?',
  ])('ne génère aucune réponse ni action pour « %s »', (message) => {
    const { onConfirm } = setup();
    send(message);

    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.getByText(/votre message n’a été ni envoyé ni enregistré/)).toBeTruthy();
    expect(screen.queryByText(/collecte/i)).toBeNull();
    expect(screen.queryByText(/Récapitulatif avant action/)).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('oriente vers les rubriques disponibles', () => {
    const { onOpenTab } = setup();
    send('Bonjour');
    fireEvent.click(screen.getAllByRole('button', { name: 'Aide & Protection' })[0]);
    expect(onOpenTab).toHaveBeenCalledWith('protection');
  });

  it('n’envoie rien quand le message est vide', () => {
    setup();
    send('   ');
    expect(screen.queryByText(/ni envoyé ni enregistré/)).toBeNull();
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

  beforeEach(() => {
    arretPiste.mockReset();
    getUserMedia.mockReset().mockResolvedValue({ getTracks: () => [{ stop: arretPiste }] });
    speak.mockReset();
    cancel.mockReset();
    vi.stubGlobal('MediaRecorder', FauxMediaRecorder);
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices: () => [{ lang: 'fr-FR', localService: true, name: 'Voix locale' }] });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      voice: unknown = null;
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    });
    URL.createObjectURL = vi.fn(() => 'blob:note-test');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    cleanup(); // démonter avant de retirer les simulations du navigateur
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
  });

  it('enregistre une note vocale réécoutable, sans l’envoyer tant que Sira n’est pas connectée', async () => {
    const { onConfirm } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer une note vocale' }));
    expect(await screen.findByRole('group', { name: /Enregistrement d’une note vocale/ })).toBeTruthy();
    expect(getUserMedia).toHaveBeenCalledWith({ audio: expect.anything() });

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la note' }));
    expect(await screen.findByText(/Note vocale · 0:01/)).toBeTruthy();
    expect(screen.getByLabelText(/Réécouter ma note vocale/)).toBeTruthy();
    expect(screen.getByText(/votre note vocale n’a été ni envoyée ni enregistrée/)).toBeTruthy();
    expect(arretPiste).toHaveBeenCalled(); // micro coupé après l'enregistrement
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('annuler une note vocale ne garde rien et coupe le micro', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer une note vocale' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Annuler la note vocale' }));
    await waitFor(() => expect(screen.getByLabelText('Message pour Sira')).toBeTruthy());
    expect(screen.queryByText(/Note vocale ·/)).toBeNull();
    expect(arretPiste).toHaveBeenCalled();
  });

  it('micro refusé : message clair, aucun enregistrement', async () => {
    getUserMedia.mockRejectedValue(Object.assign(new Error('refus'), { name: 'NotAllowedError' }));
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer une note vocale' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/accès au micro a été refusé/);
    expect(screen.queryByText(/Note vocale ·/)).toBeNull();
  });

  it('« Écouter » lit le message de Sira avec une voix française de l’appareil', () => {
    setup();
    fireEvent.click(screen.getAllByRole('button', { name: 'Écouter' })[0]);
    expect(speak).toHaveBeenCalled();
    const enonce = speak.mock.calls[0][0] as { text: string; lang: string };
    expect(enonce.lang).toBe('fr-FR');
    expect(enonce.text).toMatch(/je suis Sira/);
    expect(screen.getByRole('button', { name: 'Arrêter la lecture' })).toBeTruthy();
  });

  it('lecture automatique : la réponse suivante est lue à voix haute', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Lire les réponses de Sira à voix haute' }));
    send('Bonjour');
    const lus = speak.mock.calls.map((c) => (c[0] as { text: string }).text).join(' ');
    expect(lus).toMatch(/Mes réponses automatiques arrivent bientôt/);
  });
});
