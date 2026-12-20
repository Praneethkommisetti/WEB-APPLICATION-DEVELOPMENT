import path from 'path';
import fs from 'fs';
import express from 'express';
import { createApiApp } from './server/app.ts';

const app = createApiApp({ attachApiNotFound: true });
const isProd = process.env.NODE_ENV === 'production';

const STATIC_EXT_RE =
  /\.(js|mjs|cjs|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|eot|json|webmanifest|txt|xml)$/i;

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (!isProd) {
    // Ensure any stale Service Worker from prior builds cleanly unregisters itself
    // instead of receiving text/html from Vite's SPA fallback.
    app.get('/sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send(
        `self.addEventListener('install',function(){self.skipWaiting();});` +
          `self.addEventListener('activate',function(e){e.waitUntil((async function(){` +
          `try{var ks=await caches.keys();await Promise.all(ks.map(function(k){return caches.delete(k);}));}catch(_){}` +
          `try{await self.registration.unregister();}catch(_){}` +
          `})());});`
      );
    });
    app.get('/registerSW.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send('/* Service worker registration skipped in development mode */');
    });
    app.use('/assets', (_req, res) => {
      res.status(404).type('text/plain').send('Asset not found in development server');
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          index: false,
          setHeaders: (res, filePath) => {
            if (
              filePath.endsWith('index.html') ||
              filePath.endsWith('sw.js') ||
              filePath.endsWith('registerSW.js') ||
              filePath.endsWith('manifest.webmanifest')
            ) {
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            }
          },
        })
      );
      app.use((req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        if (req.path.startsWith('/assets/') || STATIC_EXT_RE.test(req.path)) {
          res.status(404).type('text/plain').send('Asset not found');
          return;
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EssayCraft AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
