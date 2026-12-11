import { nomFichierSur, typeReel } from './candidatures.controller';

describe('justificatifs de candidature', () => {
  it('reconnaît le type réel d’après le contenu (jamais d’après le nom ou le type annoncé)', () => {
    expect(typeReel(Buffer.from('%PDF-1.7 ...'))).toBe('application/pdf');
    expect(typeReel(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe('image/jpeg');
    expect(typeReel(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(typeReel(Buffer.from('MZ\x90\x00'))).toBeNull();
    expect(typeReel(Buffer.from('<svg onload=alert(1)>'))).toBeNull();
    expect(typeReel(Buffer.alloc(0))).toBeNull();
  });
  it('nettoie les noms de fichiers (chemins, caractères de contrôle, longueur)', () => {
    expect(nomFichierSur('..\\..\\windows\\win.ini')).toBe('win.ini');
    expect(nomFichierSur('../../etc/passwd')).toBe('passwd');
    expect(nomFichierSur('a"b<c>\u0000.pdf')).toBe('a_b_c__.pdf');
    expect(nomFichierSur('x'.repeat(300)).length).toBe(120);
    expect(nomFichierSur('')).toBe('justificatif');
    // multer transmet les noms UTF-8 décodés en latin1
    expect(nomFichierSur(Buffer.from('récépissé.pdf', 'utf8').toString('latin1'))).toBe('récépissé.pdf');
  });
});
