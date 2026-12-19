import React from 'react';
import { Modale } from '../ui';

/** Appareil, pour donner les bonnes étapes d'installation quand le navigateur ne propose pas l'installation directe. */
export type Appareil = 'iphone' | 'android' | 'ordinateur';

export function detecterAppareil(ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): Appareil {
  // iPadOS se présente comme un Mac : on le reconnaît à l'écran tactile
  const ipad = /Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || ipad) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  return 'ordinateur';
}

/** Application déjà ouverte en mode installé (écran d'accueil) : inutile de proposer l'installation. */
export function estInstallee(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches === true || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const ETAPES: Record<Appareil, { titre: string; etapes: string[] }> = {
  iphone: {
    titre: 'Sur iPhone ou iPad (Safari)',
    etapes: [
      'Ouvrez cette page dans Safari.',
      'Touchez le bouton Partager (le carré avec une flèche vers le haut), en bas ou en haut de l’écran.',
      'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».',
    ],
  },
  android: {
    titre: 'Sur Android (Chrome)',
    etapes: [
      'Ouvrez cette page dans Chrome.',
      'Touchez le menu ⋮ en haut à droite.',
      'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil », puis confirmez.',
    ],
  },
  ordinateur: {
    titre: 'Sur ordinateur (Chrome ou Edge)',
    etapes: [
      'Cliquez sur l’icône d’installation à droite de la barre d’adresse (un écran avec une flèche).',
      'Ou ouvrez le menu ⋮ (Chrome) ou … (Edge), puis « Installer Care4All » / « Applications » › « Installer ce site en tant qu’application ».',
      'Firefox et Safari sur ordinateur ne permettent pas d’installer l’application : utilisez Chrome ou Edge.',
    ],
  },
};

export const AideInstallation: React.FC<{ ouverte: boolean; onFermer: () => void; appareil?: Appareil }> = ({ ouverte, onFermer, appareil = detecterAppareil() }) => {
  const autres = (Object.keys(ETAPES) as Appareil[]).filter((a) => a !== appareil);
  return (
    <Modale ouverte={ouverte} onFermer={onFermer} titre="Installer Care4All" description="L’application s’ajoute à votre écran d’accueil, comme une application classique. Gratuit, sans passer par un magasin d’applications.">
      <div className="space-y-4 text-sm">
        <section>
          <h3 className="font-display font-bold">{ETAPES[appareil].titre}</h3>
          <ol className="mt-2 list-decimal pl-5 space-y-1.5">
            {ETAPES[appareil].etapes.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ol>
        </section>
        <details className="text-[#625C6B]">
          <summary className="cursor-pointer font-semibold">Autre appareil</summary>
          {autres.map((a) => (
            <div key={a} className="mt-3">
              <p className="font-semibold text-[#25232B]">{ETAPES[a].titre}</p>
              <ol className="mt-1 list-decimal pl-5 space-y-1">
                {ETAPES[a].etapes.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ol>
            </div>
          ))}
        </details>
        <button type="button" onClick={onFermer} className="w-full min-h-[44px] rounded-xl bg-[#673AB7] text-white font-bold">
          J’ai compris
        </button>
      </div>
    </Modale>
  );
};
