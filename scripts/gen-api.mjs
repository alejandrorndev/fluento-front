// Genera src/shared/api/schema.d.ts desde el Swagger del back.
// Lee VITE_API_URL del entorno o del archivo .env; si no está, usa http://localhost:3000.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function readApiUrlFromDotEnv() {
  const envPath = `${root}.env`;
  if (!existsSync(envPath)) return undefined;
  const line = readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.trim().startsWith('VITE_API_URL='));
  return line
    ?.slice(line.indexOf('=') + 1)
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

const apiUrl = (
  process.env.VITE_API_URL ||
  readApiUrlFromDotEnv() ||
  'http://localhost:3000'
).replace(/\/+$/, '');
const source = `${apiUrl}/api/docs-json`;
const output = 'src/shared/api/schema.d.ts';
// --default-non-nullable false: un campo con valor por defecto (p. ej. `mode` al crear sesión) sigue siendo opcional.

console.log(`Generando ${output} desde ${source}`);
execFileSync(
  process.execPath,
  [
    `${root}node_modules/openapi-typescript/bin/cli.js`,
    source,
    '-o',
    output,
    '--default-non-nullable',
    'false',
  ],
  { cwd: root, stdio: 'inherit' },
);
