import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chat, generateImage, describeImage, providerStatus } from './ai.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));

const wrap = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'THE ADVANCE ARUN AI', ...providerStatus() });
});

app.post(
  '/api/chat',
  wrap(async (req, res) => {
    const { messages, mode } = req.body ?? {};
    const result = await chat({ messages, mode });
    res.json(result);
  }),
);

app.post(
  '/api/image',
  wrap(async (req, res) => {
    const { prompt, size } = req.body ?? {};
    const result = await generateImage({ prompt, size });
    res.json(result);
  }),
);

app.post(
  '/api/vision',
  wrap(async (req, res) => {
    const { image, question } = req.body ?? {};
    const result = await describeImage({ image, question });
    res.json(result);
  }),
);

app.use(express.static(distDir, { index: false, maxAge: '1h' }));

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  const indexFile = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexFile)) {
    return res.status(503).type('text').send('Client build missing. Run "npm run build" first.');
  }
  res.sendFile(indexFile, (error) => {
    if (error) next(error);
  });
});

app.use((req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'यह रास्ता मौजूद नहीं है।' } });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = Number(error?.status) || 500;
  const code = error?.code || 'SERVER_ERROR';
  if (status >= 500) console.error('[api]', code, error?.message);
  res.status(status).json({
    error: { code, message: error?.message || 'कुछ गलत हो गया, कृपया दोबारा कोशिश करें।' },
  });
});

const isEntryPoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isEntryPoint) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    const status = providerStatus();
    console.log(`THE ADVANCE ARUN AI listening on 0.0.0.0:${port}`);
    console.log(`AI provider configured: ${status.providerConfigured} (model: ${status.chatModel})`);
  });
}

export default app;
