import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { registerAuthRoutes } from './server/authRoutes.ts';
import { COVERS_DIR, PROFILES_DIR, ensureVaultDirectories } from './server/fileVault.ts';
import { registerLibraryRoutes } from './server/libraryRoutes.ts';
import { registerProfileRoutes } from './server/profileRoutes.ts';
import { seedInitialLibraryIfEmpty } from './server/seedLibrary.ts';

async function startServer() {
  ensureVaultDirectories();
  await seedInitialLibraryIfEmpty();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';

  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());

  // Serve uploaded book cover banners and profile media
  app.use('/files/covers', express.static(COVERS_DIR));
  app.use('/files/profiles', express.static(PROFILES_DIR));

  // Register OAuth, Profiles, and Library Vault endpoints
  registerAuthRoutes(app);
  registerProfileRoutes(app);
  registerLibraryRoutes(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) {
        next();
        return;
      }
      try {
        const indexHtmlPath = path.join(process.cwd(), 'index.html');
        let template = fs.readFileSync(indexHtmlPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        next(err);
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Calligr server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Calligr server:', err);
  process.exit(1);
});
