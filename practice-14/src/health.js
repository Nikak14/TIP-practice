import { Router } from 'express';
export function createHealthRouter({ store, releaseVersion = '1.0.0' } = {}) {
  const router = Router();
  router.get('/live', (req, res) => res.json({ status: 'ok' }));
  router.get('/ready', async (req, res) => {
    try {
      if (!(await store.ping())) {
        throw new Error('Database unavailable');
      }
      res.json({ status: 'ready', version: releaseVersion });
    } catch {
      res.status(503).json({ status: 'not_ready', version: releaseVersion });
    }
  });
  return router;
}
