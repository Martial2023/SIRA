import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Session } from '../../lib/session';

// Session simulée : le décompte n'approuve rien lui-même, il ne fait que relire la session (serveur).
const etat = vi.hoisted(() => ({ session: null as unknown as Session, verifier: vi.fn() }));
vi.mock('../../lib/session', () => ({
  useSession: () => etat.session,
  useActionsSession: () => ({ verifier: etat.verifier, deconnecter: vi.fn() }),
}));

import { StudioSuivi } from './StudioPublic';

// jsdom : API du navigateur absentes, utilisées par les animations d'apparition
class ObservateurInerte {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
vi.stubGlobal('IntersectionObserver', ObservateurInerte);
window.scrollTo = () => {};

const utilisateur = (statut: 'soumis' | 'approuve', approbationAutoLe?: string): Session => ({
  statut: 'connecte',
  utilisateur: {
    id: 'u1', prenom: 'Awa', nom: 'Test', email: 'awa@ong.example', emailVerifie: true, roles: ['membre_organisation'],
    organisations: [{ id: 'o1', nom: 'ONG Test', type: 'ong', statutVerification: statut, role: 'proprietaire', ...(approbationAutoLe ? { approbationAutoLe } : {}) }],
  },
});

const afficher = () =>
  render(
    <MemoryRouter initialEntries={['/studio/suivi']}>
      <Routes>
        <Route path="/studio/suivi" element={<StudioSuivi />} />
        <Route path="/studio/espace" element={<h1>Tableau de bord</h1>} />
      </Routes>
    </MemoryRouter>,
  );

/** Avance l'horloge seconde par seconde (chaque seconde planifie la suivante après l'affichage). */
const avancer = async (secondes: number) => {
  for (let i = 0; i < secondes; i++) await act(async () => void vi.advanceTimersByTime(1000));
};

afterEach(() => {
  cleanup();
  vi.stubGlobal('IntersectionObserver', ObservateurInerte);
  vi.useRealTimers();
});

describe('StudioSuivi — approbation automatique (phase de test)', () => {
  it('affiche le décompte, relit la session à zéro puis ouvre le tableau de bord une fois approuvé', async () => {
    vi.useFakeTimers();
    etat.session = utilisateur('soumis', new Date(Date.now() + 60_000).toISOString());
    etat.verifier.mockImplementation(async () => {
      etat.session = utilisateur('approuve');
    });
    const vue = afficher();
    expect(screen.getByText('Phase de test')).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('1:00');
    await avancer(30);
    expect(screen.getByRole('timer').textContent).toBe('0:30');
    expect(etat.verifier).not.toHaveBeenCalled();
    await avancer(31);
    expect(etat.verifier).toHaveBeenCalled();
    // La session relue (approuvée) est transmise à l'écran : ouverture du tableau de bord.
    vue.rerender(
      <MemoryRouter initialEntries={['/studio/suivi']}>
        <Routes>
          <Route path="/studio/suivi" element={<StudioSuivi />} />
          <Route path="/studio/espace" element={<h1>Tableau de bord</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Tableau de bord' })).toBeTruthy();
  });

  it('sans approbation automatique prévue : aucun décompte (vérification humaine)', () => {
    etat.session = utilisateur('soumis');
    afficher();
    expect(screen.queryByText('Phase de test')).toBeNull();
    expect(screen.queryByRole('timer')).toBeNull();
  });
});
