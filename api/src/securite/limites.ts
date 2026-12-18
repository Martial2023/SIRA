/** Limite des tentatives sur les routes d'authentification (par adresse IP et par minute). */
export const LIMITE_AUTH = {
  default: {
    ttl: 60_000,
    limit: () => Number(process.env.LIMITE_AUTH_PAR_MINUTE ?? (process.env.NODE_ENV === 'test' ? 1000 : 10)),
  },
};

/** Limite des publications dans la Communauté (questions, réponses, signalements), par adresse IP et par 10 minutes. */
export const LIMITE_COMMUNAUTE = {
  default: {
    ttl: 600_000,
    limit: () => Number(process.env.LIMITE_COMMUNAUTE_PAR_10_MIN ?? (process.env.NODE_ENV === 'test' ? 1000 : 20)),
  },
};

/** Limite des messages envoyés à Sira (texte ou vocal), par adresse IP et par 10 minutes. */
export const LIMITE_SIRA = {
  default: {
    ttl: 600_000,
    limit: () => Number(process.env.LIMITE_SIRA_PAR_10_MIN ?? (process.env.NODE_ENV === 'test' ? 1000 : 30)),
  },
};
