/** Limite des tentatives sur les routes d'authentification (par adresse IP et par minute). */
export const LIMITE_AUTH = {
  default: {
    ttl: 60_000,
    limit: () => Number(process.env.LIMITE_AUTH_PAR_MINUTE ?? (process.env.NODE_ENV === 'test' ? 1000 : 10)),
  },
};
