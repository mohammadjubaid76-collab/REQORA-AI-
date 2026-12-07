import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { AnalyzeRequestSchema } from './src/lib/schemas.ts';
import {
  AnalysisServiceError,
  analyzeClientRequestWithGemini,
} from './src/lib/analyzeService.ts';
import type { AnalysisResult } from './src/types/reqora.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local first (if present), then .env
dotenv.config({ path: path.resolve(__dirname, '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const PORT = Number(process.env.PORT) || 3000;

export function getConfiguredApiKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env.GEMINI_API_KEY?.trim();
  if (
    !raw ||
    raw === 'paste_your_actual_key_here' ||
    raw === 'your_actual_gemini_api_key'
  ) {
    return null;
  }
  return raw;
}

export interface ApiAppOptions {
  getApiKey?: () => string | null;
  analyzeFn?: (requestText: string, apiKey: string) => Promise<AnalysisResult>;
}

export function createApiApp(options: ApiAppOptions = {}) {
  const getApiKey = options.getApiKey ?? (() => getConfiguredApiKey());
  const analyzeFn = options.analyzeFn ?? analyzeClientRequestWithGemini;

  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Handle malformed JSON request bodies cleanly
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({
          error: 'Request body must be valid JSON.',
          code: 'MALFORMED_REQUEST_JSON',
          demoAvailable: false,
        });
        return;
      }
      next(err);
    }
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(getApiKey()),
    });
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const parsed = AnalyzeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        const message =
          parsed.error.issues[0]?.message ?? 'Invalid client request payload.';
        res.status(400).json({
          error: message,
          code: 'INVALID_INPUT',
          demoAvailable: false,
        });
        return;
      }

      const apiKey = getApiKey();
      if (!apiKey) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is missing. Add GEMINI_API_KEY to .env.local in the project root and restart the development server, or run Demo Mode with sample data.',
          code: 'MISSING_API_KEY',
          demoAvailable: true,
        });
        return;
      }

      const result = await analyzeFn(parsed.data.requestText, apiKey);
      res.status(200).json(result);
    } catch (err: unknown) {
      if (err instanceof AnalysisServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          demoAvailable: err.demoAvailable,
        });
        return;
      }

      console.error('Unexpected /api/analyze error code: INTERNAL_ERROR');
      res.status(500).json({
        error: 'An unexpected server error occurred. Please retry or try Demo Mode.',
        code: 'INTERNAL_ERROR',
        demoAvailable: true,
      });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'API route not found.',
      code: 'NOT_FOUND',
      demoAvailable: false,
    });
  });

  return app;
}

export async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  }

  return httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Reqora AI server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectEntry = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(__filename);
  } catch {
    return false;
  }
})();

if (isDirectEntry) {
  startServer();
}
