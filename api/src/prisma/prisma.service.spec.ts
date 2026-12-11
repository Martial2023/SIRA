import { avecDelaisDeConnexion } from './prisma.service';

describe('avecDelaisDeConnexion', () => {
  it('ajoute les délais absents', () => {
    expect(avecDelaisDeConnexion('postgresql://u:p@h/db?sslmode=require')).toBe('postgresql://u:p@h/db?sslmode=require&pool_timeout=30&connect_timeout=30');
    expect(avecDelaisDeConnexion('postgresql://u:p@h/db')).toBe('postgresql://u:p@h/db?pool_timeout=30&connect_timeout=30');
  });
  it('conserve une valeur déjà fixée', () => {
    expect(avecDelaisDeConnexion('postgresql://u:p@h/db?connect_timeout=15')).toBe('postgresql://u:p@h/db?connect_timeout=15&pool_timeout=30');
    expect(avecDelaisDeConnexion('postgresql://u:p@h/db?pool_timeout=5&connect_timeout=5')).toBe('postgresql://u:p@h/db?pool_timeout=5&connect_timeout=5');
  });
  it('laisse une URL absente telle quelle', () => {
    expect(avecDelaisDeConnexion(undefined)).toBeUndefined();
  });
});
