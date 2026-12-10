import React from 'react';
import { Link } from 'react-router-dom';
import { choisirProfilApercu, lireProfilApercu, profilApercu, PROFILS_APERCU, ProfilApercuId } from './profils';

/**
 * Bannière permanente du MODE APERÇU (développement local uniquement) avec le choix du profil fictif.
 * Rendue seulement si `MODE_APERCU` est vrai : absente de la version publiée.
 */
export const BandeauApercu: React.FC = () => {
  const actuel = lireProfilApercu();
  const profil = profilApercu(actuel);
  return (
    <div role="note" aria-label="Mode aperçu" className="px-3 sm:px-4 py-1.5 text-xs font-semibold text-white bg-[#25232B]">
      <div className="max-w-[90rem] mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="font-extrabold tracking-wide text-[#F5C84B]">MODE APERÇU — DONNÉES FICTIVES</span>
        <span className="hidden sm:inline text-white/80">Aperçu développeur local, version jamais publiée.</span>
        <label className="inline-flex items-center gap-1.5">
          <span className="text-white/80">Profil fictif :</span>
          <select
            value={actuel}
            onChange={(e) => choisirProfilApercu(e.target.value as ProfilApercuId)}
            className="min-h-0 h-7 rounded-md bg-white text-[#25232B] text-xs font-semibold px-1.5"
            title={profil.description}
          >
            {PROFILS_APERCU.map((p) => (
              <option key={p.id} value={p.id}>
                {p.libelle}
              </option>
            ))}
          </select>
        </label>
        {actuel === 'moderateur' && (
          <Link to="/apercu/moderation" className="min-h-0 underline underline-offset-2 text-[#F5C84B]">
            Prototype de modération
          </Link>
        )}
      </div>
    </div>
  );
};
