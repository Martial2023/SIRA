import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { activitesApi } from '../../api/activites';
import type { InscriptionVue } from '../../api/contrats-publics';
import { ServiceNonConnecteError } from '../../lib/auth';
import { useSession } from '../../lib/session';
import { theme } from '../../theme/theme';

/** Profil : inscriptions enregistrées par le serveur (aucune inscription locale). */
export const MesInscriptions: React.FC = () => {
  const p = theme.palette;
  const session = useSession();
  const [etat, setEtat] = useState<InscriptionVue[] | 'chargement' | 'indisponible' | 'erreur'>('chargement');

  useEffect(() => {
    if (session.statut !== 'connecte') {
      setEtat('indisponible');
      return;
    }
    let actif = true;
    activitesApi
      .mesInscriptions()
      .then((l) => actif && setEtat(l.filter((i) => i.statut === 'confirmee' || i.statut === 'presente')))
      .catch((e) => actif && setEtat(e instanceof ServiceNonConnecteError ? 'indisponible' : 'erreur'));
    return () => {
      actif = false;
    };
  }, [session.statut]);

  const n = Array.isArray(etat) ? etat.length : 0;
  return (
    <div className="p-4 rounded-2xl border" style={{ borderColor: p.border }}>
      <div className="font-display font-bold text-sm">Mes inscriptions{Array.isArray(etat) ? ` (${n})` : ''}</div>
      <ul className="mt-2 space-y-1 text-xs" style={{ color: p.muted }}>
        {etat === 'chargement' && <li>Chargement…</li>}
        {etat === 'indisponible' && <li>Vos inscriptions s’afficheront ici lorsque votre compte sera connecté au service.</li>}
        {etat === 'erreur' && <li role="alert">Vos inscriptions n’ont pas pu être chargées.</li>}
        {Array.isArray(etat) && n === 0 && <li>Aucune inscription enregistrée pour le moment.</li>}
        {Array.isArray(etat) &&
          etat.map((i) => (
            <li key={i.campagneId}>
              •{' '}
              <Link className="underline" to={`/app/campagnes?campagne=${encodeURIComponent(i.campagne.slug)}`}>
                {i.campagne.titre}
              </Link>{' '}
              — {new Date(i.campagne.debut).toLocaleDateString('fr-FR')}, {i.campagne.ville}
            </li>
          ))}
      </ul>
    </div>
  );
};
