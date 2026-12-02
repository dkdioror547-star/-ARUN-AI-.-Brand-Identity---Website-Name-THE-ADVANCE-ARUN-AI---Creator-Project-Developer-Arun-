import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Environment must be ready before the app module reads it on first request.
const originalEnv = { ...process.env };
process.env.AI_API_KEY = '';
process.env.OPENAI_API_KEY = '';

const { default: app } = await import('../server/index.js');

let appServer;
let baseUrl;
let mockProvider;
let mockBaseUrl;
let lastProviderRequest = null;

function startMockProvider() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        let body = {};
        try {
          body = JSON.parse(raw || '{}');
        } catch {
          body = {};
        }
        lastProviderRequest = { url: req.url, authorization: req.headers.authorization, body };

        if (req.url.endsWith('/images/generations')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ data: [{ b64_json: 'aW1hZ2UtYnl0ZXM=' }] }));
          return;
        }

        const isVision = Array.isArray(body?.messages?.[1]?.content);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: isVision ? 'फोटो में एक किताब और कॉपी दिख रही है।' : 'नमस्ते! मैं THE ADVANCE ARUN AI हूँ।',
                },
              },
            ],
          }),
        );
      });
    });
    // Bind on all interfaces so the same code path works inside a container.
    server.listen(0, '0.0.0.0', () => resolve(server));
  });
}

function startApp() {
  return new Promise((resolve) => {
    const server = app.listen(0, '0.0.0.0', () => resolve(server));
  });
}

test.before(async () => {
  mockProvider = await startMockProvider();
  mockBaseUrl = `http://127.0.0.1:${mockProvider.address().port}`;
  appServer = await startApp();
  baseUrl = `http://127.0.0.1:${appServer.address().port}`;
});

test.after(async () => {
  process.env = { ...originalEnv };
  await new Promise((resolve) => appServer.close(resolve));
  await new Promise((resolve) => mockProvider.close(resolve));
});

function connectProvider() {
  process.env.AI_API_KEY = 'test-key';
  process.env.AI_BASE_URL = mockBaseUrl;
}

function disconnectProvider() {
  process.env.AI_API_KEY = '';
  process.env.OPENAI_API_KEY = '';
  process.env.AI_BASE_URL = mockBaseUrl;
}

test('health endpoint reports app identity and provider state', async () => {
  disconnectProvider();
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.status, 'ok');
  assert.equal(data.app, 'THE ADVANCE ARUN AI');
  assert.equal(data.provider, 'openai-compatible');
  assert.equal(data.providerConfigured, false);
  assert.ok(Array.isArray(data.modes) && data.modes.length >= 4);
});

test('chat returns a clear PROVIDER_NOT_CONFIGURED error when no key is set', async () => {
  disconnectProvider();
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'नमस्ते' }] }),
  });
  assert.equal(response.status, 503);
  const data = await response.json();
  assert.equal(data.error.code, 'PROVIDER_NOT_CONFIGURED');
  assert.match(data.error.message, /OPENAI_API_KEY/);
});

test('chat reaches the configured provider with the selected mode prompt', async () => {
  connectProvider();
  lastProviderRequest = null;
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      mode: 'study',
      messages: [{ role: 'user', content: 'फ़ोटोसिंथेसिस समझाओ' }],
    }),
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.match(data.reply, /THE ADVANCE ARUN AI/);
  assert.equal(data.provider, 'openai-compatible');
  assert.equal(data.mode, 'study');

  assert.ok(lastProviderRequest, 'provider should have been called');
  assert.equal(lastProviderRequest.url, '/chat/completions');
  assert.equal(lastProviderRequest.authorization, 'Bearer test-key');
  assert.equal(lastProviderRequest.body.messages[0].role, 'system');
  assert.match(lastProviderRequest.body.messages[0].content, /अभ्यास सवाल/);
  assert.equal(lastProviderRequest.body.messages.at(-1).content, 'फ़ोटोसिंथेसिस समझाओ');
});

test('chat rejects an empty message list', async () => {
  connectProvider();
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [] }),
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.equal(data.error.code, 'INVALID_REQUEST');
});

test('image endpoint returns a provider generated image', async () => {
  connectProvider();
  const response = await fetch(`${baseUrl}/api/image`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: 'हिमालय पर सूर्योदय, सिनेमैटिक' }),
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.images.length, 1);
  assert.match(data.images[0], /^data:image\/png;base64,/);
  assert.equal(lastProviderRequest.url, '/images/generations');
});

test('vision endpoint sends the uploaded photo to the provider', async () => {
  connectProvider();
  const response = await fetch(`${baseUrl}/api/vision`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/gEB7gHqAAAAAElFTkSuQmCC',
      question: 'फोटो में क्या है?',
    }),
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.match(data.reply, /फोटो/);
  const userContent = lastProviderRequest.body.messages[1].content;
  assert.equal(userContent[0].text, 'फोटो में क्या है?');
  assert.match(userContent[1].image_url.url, /^data:image\/png;base64,/);
});

test('vision rejects a non-image payload', async () => {
  connectProvider();
  const response = await fetch(`${baseUrl}/api/vision`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ image: 'not-an-image' }),
  });
  assert.equal(response.status, 400);
});

const distIndex = path.join(repoRoot, 'dist', 'index.html');

test('serves the built client', { skip: !fs.existsSync(distIndex) }, async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /THE ADVANCE ARUN AI/);
  assert.match(html, /<div id="root">/);
});
