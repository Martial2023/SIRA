import React, { createContext, useContext, useState } from 'react';
import { PwaDemoUser, StudioEntityType, StudioSessionUser, VerificationStatus } from '../types/care4all';

export const STUDIO_DEMO_PROFILES: Record<string, StudioSessionUser> = {
  ordinary_user: {
    id: 'usr-demo-01',
    name: 'Koffi Mensah (Utilisateur standard démo)',
    email: 'koffi.mensah@exemple.bj',
    role: 'utilisateur',
    verificationStatus: 'brouillon',
    organizationOrSpecialty: 'Compte public sans habilitation Studio',
    submittedAt: '—',
    ownDocuments: [],
    reviewNote: 'Aucune demande professionnelle déposée.',
  },
  pending_expert: {
    id: 'exp-demo-pending',
    name: 'Dr. Afiavi Dossou (Candidature en attente démo)',
    email: 'afiavi.dossou@exemple-benin.org',
    role: 'expert',
    verificationStatus: 'verification',
    organizationOrSpecialty: 'Médecin • Santé reproductive & adolescents (Cotonou)',
    submittedAt: '26 nov. 2026 • 10:15',
    ownDocuments: ['diplome_doctorat_demo.pdf', 'attestation_ordre_demo.pdf'],
    reviewNote: 'Dossier en cours d’examen humain. L’accès aux outils Studio Expert reste bloqué jusqu’à approbation.',
  },
  approved_ong: {
    id: 'ong-demo-ok',
    name: 'ONG Espoir Santé Cotonou [Démo approuvée]',
    email: 'direction@espoirsante-demo.org',
    role: 'ong',
    verificationStatus: 'approuve',
    organizationOrSpecialty: 'ONG Santé communautaire & Dépistage',
    submittedAt: '12 nov. 2026 • 09:00',
    ownDocuments: ['recepisse_ong_demo.pdf', 'statuts_demo.pdf'],
    reviewNote: 'Dossier approuvé après contrôle humain de démonstration.',
  },
  approved_expert: {
    id: 'exp-demo-ok',
    name: 'Dr. Mireille Houngbédji [Démo approuvée]',
    email: 'mireille.h@exemple-benin.org',
    role: 'expert',
    verificationStatus: 'approuve',
    organizationOrSpecialty: 'Médecin santé publique • Porto-Novo',
    submittedAt: '10 nov. 2026 • 14:20',
    ownDocuments: ['diplome_sante_publique_demo.pdf', 'carte_ordre_demo.pdf'],
    reviewNote: 'Habilitation Expert active en démonstration.',
  },
  approved_structure: {
    id: 'str-demo-ok',
    name: 'Centre Médico-Social Fidjrossè [Démo approuvée]',
    email: 'contact@cms-fidjrosse-demo.bj',
    role: 'structure',
    verificationStatus: 'approuve',
    organizationOrSpecialty: 'Structure sanitaire agréée • Cotonou',
    submittedAt: '08 nov. 2026 • 11:30',
    ownDocuments: ['autorisation_ministere_demo.pdf', 'liste_equipe_demo.pdf'],
    reviewNote: 'Structure sanitaire habilitée en démonstration.',
  },
};

interface AuthContextValue {
  pwaUser: PwaDemoUser | null;
  loginPwaDemo: (name?: string, contact?: string) => void;
  logoutPwaDemo: () => void;
  studioUser: StudioSessionUser | null;
  loginStudioProfile: (profileKey: keyof typeof STUDIO_DEMO_PROFILES) => void;
  loginStudioCustom: (email: string, role: 'utilisateur' | StudioEntityType) => void;
  submitStudioApplication: (
    entityType: StudioEntityType,
    name: string,
    email: string,
    specialty: string,
    docs: string[],
    status?: VerificationStatus
  ) => void;
  logoutStudio: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pwaUser, setPwaUser] = useState<PwaDemoUser | null>(null);
  const [studioUser, setStudioUser] = useState<StudioSessionUser | null>(null);

  const loginPwaDemo = (name = 'Aïcha B. (Compte démo)', contact = '+229 01 97 00 00 00') => {
    setPwaUser({ id: 'pwa-demo-user', name, contact });
  };

  const logoutPwaDemo = () => setPwaUser(null);

  const loginStudioProfile = (profileKey: keyof typeof STUDIO_DEMO_PROFILES) => {
    setStudioUser(STUDIO_DEMO_PROFILES[profileKey]);
  };

  const loginStudioCustom = (email: string, role: 'utilisateur' | StudioEntityType) => {
    if (role === 'utilisateur') {
      setStudioUser({ ...STUDIO_DEMO_PROFILES.ordinary_user, email });
      return;
    }
    if (role === 'ong') {
      setStudioUser({ ...STUDIO_DEMO_PROFILES.approved_ong, email });
      return;
    }
    if (role === 'structure') {
      setStudioUser({ ...STUDIO_DEMO_PROFILES.approved_structure, email });
      return;
    }
    setStudioUser({ ...STUDIO_DEMO_PROFILES.pending_expert, email });
  };

  const submitStudioApplication = (
    entityType: StudioEntityType,
    name: string,
    email: string,
    specialty: string,
    docs: string[],
    status: VerificationStatus = 'soumis'
  ) => {
    setStudioUser({
      id: `cand-${Date.now()}`,
      name,
      email,
      role: entityType,
      verificationStatus: status,
      organizationOrSpecialty: specialty,
      submittedAt: 'À l’instant (simulation locale)',
      ownDocuments: docs,
      reviewNote:
        'Dossier soumis en file d’examen humain. Les outils Studio restent verrouillés jusqu’à approbation.',
    });
  };

  const logoutStudio = () => setStudioUser(null);

  return (
    <AuthContext.Provider
      value={{
        pwaUser,
        loginPwaDemo,
        logoutPwaDemo,
        studioUser,
        loginStudioProfile,
        loginStudioCustom,
        submitStudioApplication,
        logoutStudio,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useCareAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useCareAuth doit être utilisé dans AuthProvider');
  return ctx;
}

