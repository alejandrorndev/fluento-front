import type { Health } from '@/features/health/useHealth';

/** `GET /health` con la API y la base de datos arriba, con la versión y el commit del back. */
export const healthOk: Health = {
  status: 'ok',
  database: 'up',
  version: '0.6.0',
  commit: 'a1b2c3d',
};
