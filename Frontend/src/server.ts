import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { isExaConfigured, searchWeb } from './server/exa-web-search';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use((req, res, next) => {
  if (/^\/(login|register|verify-email|reset-password|dashboard|admin|cv|cv-builder)(\/|$)/.test(req.path)) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
});

// Exa web search for the app/agent. Server-only, so EXA_API_KEY never reaches
// the browser bundle.
app.get('/exa/search', async (req, res) => {
  const query = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  if (!query) {
    res.status(400).json({ error: 'Missing search query. Use /exa/search?q=your+query&limit=5.' });
    return;
  }

  if (!isExaConfigured()) {
    res.status(503).json({ error: 'EXA_API_KEY is not configured on the server.' });
    return;
  }

  const limit = Number.parseInt(String(req.query['limit'] ?? ''), 10);

  try {
    const results = await searchWeb(query, Number.isNaN(limit) ? undefined : limit);
    res.json({ query, results });
  } catch (error) {
    console.error('Exa web search failed:', error instanceof Error ? error.message : error);
    res.status(502).json({ error: 'Exa web search failed.' });
  }
});

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => {
      if (response) {
        writeResponseToNodeResponse(response, res);
      } else {
        const indexPath = join(browserDistFolder, 'index.html');
        if (existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          next();
        }
      }
    })
    .catch(next);
});


if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}


export const reqHandler = createNodeRequestHandler(app);
