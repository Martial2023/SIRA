/**
 * `npm run dev` : lance l'API NestJS (api/.env, base de développement) et le frontend Vite ensemble.
 * Ctrl+C arrête les deux. Développement local uniquement. Le site seul : `npm run dev:site`.
 */
import { spawn } from 'node:child_process';

const processus = [
  spawn('npm', ['--prefix', 'api', 'run', 'dev'], { stdio: 'inherit', shell: true }),
  spawn('npm', ['run', 'dev:site'], { stdio: 'inherit', shell: true }),
];

const arreter = (code = 0) => {
  for (const p of processus) if (p.exitCode === null) p.kill();
  process.exit(code);
};
process.on('SIGINT', () => arreter(0));
process.on('SIGTERM', () => arreter(0));
for (const p of processus) p.on('exit', (code) => arreter(code ?? 0));
