import React, { useState } from 'react';
import { BookOpen, Calendar, Compass, Heart, MessagesSquare, PlayCircle, Search, SearchX, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Accordeon,
  Badge,
  BarreRecherche,
  Bouton,
  BoutonIcone,
  Carte,
  CarteIllustree,
  CompositionPictos,
  EtatErreur,
  EtatVide,
  Field,
  Modale,
  Onglets,
  PucesFiltre,
  Squelette,
  SqueletteCarte,
  useToast,
} from './index';
import { FAMILLES, RUBRIQUES } from '../../theme/rubriques';

/**
 * Catalogue du design system (mode aperçu développeur uniquement, route /catalogue).
 * Montre chaque composant dans ses états : normal, survol, focus, actif, désactivé, chargement, erreur.
 */
const Bloc: React.FC<{ titre: string; children: React.ReactNode }> = ({ titre, children }) => (
  <section className="space-y-4">
    <h2 className="font-display font-extrabold text-2xl tracking-[-0.02em]">{titre}</h2>
    {children}
  </section>
);

export const Catalogue: React.FC = () => {
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<('tout' | 'depistage' | 'sang' | 'sensibilisation')[]>(['tout']);
  const [onglet, setOnglet] = useState<'cartes' | 'calendrier'>('cartes');
  const [modale, setModale] = useState(false);
  const [favori, setFavori] = useState(false);
  const toast = useToast();

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#25232B]">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-12">
        <header className="space-y-2">
          <Badge ton="violet">Design system Care4All — Direction A</Badge>
          <h1 className="font-display font-extrabold text-4xl tracking-[-0.03em]">Catalogue des composants</h1>
          <p className="text-[#625C6B]">Page de développement (mode aperçu), jamais publiée. <Link className="underline font-semibold" to="/app">Ouvrir la PWA</Link></p>
        </header>

        <Bloc titre="Familles de couleurs">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(FAMILLES).map(([nom, f]) => (
              <div key={nom} className="rounded-3xl overflow-hidden border border-[#E6DFD3] bg-white">
                <div className="h-14" style={{ backgroundColor: f.plein }} />
                <div className="h-10" style={{ backgroundColor: f.fond }} />
                <p className="px-3 py-2 text-sm font-bold capitalize">{nom}</p>
              </div>
            ))}
          </div>
        </Bloc>

        <Bloc titre="Boutons">
          <div className="flex flex-wrap gap-3 items-center">
            <Bouton>Primaire</Bouton>
            <Bouton variante="secondaire">Secondaire</Bouton>
            <Bouton variante="accent">Accent</Bouton>
            <Bouton variante="contour">Contour</Bouton>
            <Bouton variante="fantome">Fantôme</Bouton>
            <Bouton variante="danger">Danger</Bouton>
            <Bouton disabled>Désactivé</Bouton>
            <Bouton chargement libelleChargement="Chargement…">Chargement</Bouton>
            <Bouton taille="sm">Petit</Bouton>
            <Bouton taille="lg">Grand</Bouton>
            <BoutonIcone libelle="Notifications" icone={<Search className="w-5 h-5" />} pastille />
            <BoutonIcone libelle="Ajouter aux favoris" icone={<Heart className="w-5 h-5" />} actif={favori} onClick={() => setFavori((f) => !f)} />
          </div>
        </Bloc>

        <Bloc titre="Badges">
          <div className="flex flex-wrap gap-2">
            {(['violet', 'turquoise', 'rose', 'orange', 'jaune', 'neutre', 'plein'] as const).map((t) => (
              <Badge key={t} ton={t}>{t}</Badge>
            ))}
          </div>
        </Bloc>

        <Bloc titre="Champs">
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Champ normal" placeholder="Saisie" />
            <Field label="Champ valide" defaultValue="contact@exemple.org" valid />
            <Field label="Champ en erreur" defaultValue="contact@" error="Adresse e-mail invalide." />
          </div>
        </Bloc>

        <Bloc titre="Recherche, filtres et onglets">
          <BarreRecherche valeur={recherche} onChange={setRecherche} />
          <PucesFiltre
            libelle="Type de campagne"
            options={[
              { id: 'tout', label: 'Tout' },
              { id: 'depistage', label: 'Dépistage' },
              { id: 'sang', label: 'Don de sang' },
              { id: 'sensibilisation', label: 'Sensibilisation' },
            ]}
            valeur={filtre}
            onChange={setFiltre}
          />
          <Onglets libelle="Affichage" onglets={[{ id: 'cartes', label: 'Cartes' }, { id: 'calendrier', label: 'Calendrier' }]} actif={onglet} onChange={setOnglet} />
        </Bloc>

        <Bloc titre="Cartes">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <CarteIllustree titre="Santé & Conseils" sousTitre="Comprendre sans tabou" teinte="jaune" format="haute" visuel={<BookOpen className="w-24 h-24 opacity-90" strokeWidth={1.25} />} />
            <CarteIllustree titre="Campagnes & Soins" sousTitre="Près de chez vous" teinte="turquoise" visuel={<Calendar className="w-20 h-20" strokeWidth={1.25} />} />
            <CarteIllustree titre="Accueil" sousTitre="Care4All" teinte="violet" visuel={<Compass className="w-20 h-20" strokeWidth={1.25} />} />
          </div>
          <div className="space-y-3">
            <CarteIllustree format="bande" titre={RUBRIQUES.lives.label} sousTitre="Lives et replays" teinte="peche" visuel={<PlayCircle className="w-16 h-16" strokeWidth={1.25} />} />
            <CarteIllustree format="bande" titre={RUBRIQUES.communaute.label} sousTitre="Échanges modérés" teinte="rose" visuel={<MessagesSquare className="w-16 h-16" strokeWidth={1.25} />} />
            <CarteIllustree format="bande" titre={RUBRIQUES.annuaire.label} sousTitre="ONG, experts, structures" teinte="menthe" visuel={<Stethoscope className="w-16 h-16" strokeWidth={1.25} />} />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Carte className="p-5"><p className="font-display font-bold">Carte blanche</p><p className="text-sm text-[#625C6B]">Surface standard</p></Carte>
            <Carte teinte="lavande" className="p-5"><p className="font-display font-bold">Carte lavande</p></Carte>
            <Carte teinte="menthe" className="p-5"><p className="font-display font-bold">Carte menthe</p></Carte>
          </div>
        </Bloc>

        <Bloc titre="Illustration de remplacement">
          <div className="max-w-xs rounded-[2rem] p-6 bg-[#673AB7]">
            <CompositionPictos principale={BookOpen} satellites={[Heart, Calendar]} accent="#673AB7" pastilles={['#F5C84B', '#FCE5EF']} />
          </div>
        </Bloc>

        <Bloc titre="États">
          <EtatVide titre="Aucun résultat" message="Essayez un autre mot-clé ou retirez un filtre." icone={<SearchX className="w-9 h-9 text-[#673AB7]" />} action={{ libelle: 'Effacer les filtres', onClick: () => {} }} />
          <EtatErreur message="Le service Care4All ne répond pas. Vérifiez votre connexion puis réessayez." onReessayer={() => {}} />
          <div className="grid sm:grid-cols-3 gap-4">
            <SqueletteCarte />
            <SqueletteCarte />
            <div className="space-y-2"><Squelette className="h-12 w-12" rond /><Squelette className="h-4 w-3/4" /><Squelette className="h-4 w-1/2" /></div>
          </div>
        </Bloc>

        <Bloc titre="Accordéon, modale et notifications">
          <Accordeon
            ouvertParDefaut={0}
            elements={[
              { titre: 'Qui peut voir mes informations ?', contenu: 'Seules les informations que vous choisissez de rendre publiques.' },
              { titre: 'Comment fonctionne la sortie rapide ?', contenu: 'Le bouton ou deux appuis sur Échap ouvrent une page neutre.' },
            ]}
          />
          <div className="flex flex-wrap gap-3">
            <Bouton variante="contour" onClick={() => setModale(true)}>Ouvrir une modale</Bouton>
            <Bouton variante="fantome" onClick={() => toast('info', 'Exemple de notification d’information.')}>Toast info</Bouton>
            <Bouton variante="fantome" onClick={() => toast('erreur', 'Le service n’est pas encore connecté.')}>Toast erreur</Bouton>
          </div>
          <Modale ouverte={modale} onFermer={() => setModale(false)} titre="Exemple de modale" description="Panneau ancré en bas sur mobile, centré sur ordinateur.">
            <p className="text-[0.9375rem]">Le focus reste dans la modale ; Échap la ferme et rend le focus au bouton d’origine.</p>
            <Bouton className="mt-5" pleineLargeur onClick={() => setModale(false)}>Compris</Bouton>
          </Modale>
        </Bloc>
      </div>
    </div>
  );
};
