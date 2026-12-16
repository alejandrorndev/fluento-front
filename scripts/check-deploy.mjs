// Comprueba que el front está listo para desplegarse en Vercel.
// - vercel.json: JSON válido, proxy /api al back de Render, fallback SPA y buildCommand que vacía
//   VITE_API_URL.
// - dist/: ningún archivo lleva localhost ni 127.0.0.1 horneado (en producción la app llama a /api
//   en el mismo origen). Única excepción: el literal `http://localhost` de react-router.
// Uso: `VITE_API_URL= pnpm build && pnpm check:deploy`.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(root, 'dist');

const API_SOURCE = '/api/:path*';
const API_DESTINATION = 'https://fluento-back.onrender.com/api/:path*';
const SPA_DESTINATION = '/index.html';
const FORBIDDEN = /localhost|127\.0\.0\.1/g;
// react-router usa el literal `http://localhost` (sin puerto ni ruta) como URL base de reserva para
// `new URL()`; no es una llamada a la API. Se permite solo ese literal exacto entre comillas.
const ALLOWED = /(["'`])http:\/\/localhost\1/g;

const errors = [];

function checkVercelJson() {
  let config;
  try {
    config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  } catch (error) {
    errors.push(`vercel.json no se puede leer o no es JSON válido: ${error.message}`);
    return;
  }

  const rewrites = Array.isArray(config.rewrites) ? config.rewrites : [];
  const apiRewrite = rewrites.find((r) => r.source === API_SOURCE);
  if (!apiRewrite) {
    errors.push(`vercel.json: falta el rewrite con source "${API_SOURCE}".`);
  } else if (apiRewrite.destination !== API_DESTINATION) {
    errors.push(
      `vercel.json: el rewrite "${API_SOURCE}" apunta a "${apiRewrite.destination}" y debería apuntar a "${API_DESTINATION}".`,
    );
  }

  if (!rewrites.some((r) => r.destination === SPA_DESTINATION)) {
    errors.push(`vercel.json: falta el fallback SPA hacia "${SPA_DESTINATION}".`);
  }

  const buildCommand = typeof config.buildCommand === 'string' ? config.buildCommand : '';
  if (!/(^|\s)VITE_API_URL=(\s|$)/.test(buildCommand)) {
    errors.push(
      `vercel.json: buildCommand debe vaciar VITE_API_URL (p. ej. "VITE_API_URL= pnpm build"); tiene "${buildCommand}".`,
    );
  }
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

function checkDist() {
  if (!existsSync(distDir)) {
    errors.push('No existe dist/. Construye antes con `VITE_API_URL= pnpm build`.');
    return;
  }
  for (const file of walk(distDir)) {
    const content = readFileSync(file, 'latin1').replace(ALLOWED, '');
    for (const match of content.matchAll(FORBIDDEN)) {
      const context = content.slice(Math.max(0, match.index - 40), match.index + 40);
      errors.push(
        `dist/${relative(distDir, file).replaceAll('\\', '/')} contiene "${match[0]}": …${context}…`,
      );
    }
  }
}

checkVercelJson();
checkDist();

if (errors.length > 0) {
  console.error('check:deploy falló:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log('check:deploy OK: vercel.json correcto y dist/ sin localhost ni 127.0.0.1.');
