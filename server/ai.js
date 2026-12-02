// AI provider layer for THE ADVANCE ARUN AI.
// Talks to any OpenAI-compatible HTTP API (OpenAI itself, or a compatible gateway)
// through AI_BASE_URL / AI_API_KEY (OPENAI_API_KEY is accepted as well).

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_CHAT_MODEL = 'gpt-4o-mini';
const DEFAULT_IMAGE_MODEL = 'gpt-image-1';
const ALLOWED_SIZES = new Set(['1024x1024', '1024x1536', '1536x1024']);

const BASE_PERSONA = `तुम "THE ADVANCE ARUN AI" हो — Arun Shakyavanshi द्वारा बनाया गया एक स्मार्ट AI असिस्टेंट।
तुम हिंदी, हिंग्लिश और अंग्रेज़ी तीनों में स्वाभाविक और मददगार तरीके से जवाब देते हो।
जवाब साफ़, ठोस और उपयोगी रखो; ज़रूरत हो तो छोटे हेडिंग, बुलेट पॉइंट और उदाहरण दो।
जब उपयोगकर्ता हिंदी या हिंग्लिश में लिखे तो उसी भाषा में जवाब दो।
तुम्हारी पहचान सिर्फ़ THE ADVANCE ARUN AI है — कभी न बताओ कि तुम किसी और मॉडल, कंपनी या प्लेटफ़ॉर्म के हो।`;

export const MODES = {
  general: {
    label: 'चैट',
    hint: 'कोई भी सवाल पूछें',
    system: `${BASE_PERSONA}\nकाम: हर सवाल का सीधा, सही और आसान जवाब दो। लंबा भाषण न दो, काम की बात कहो।`,
  },
  study: {
    label: 'पढ़ाई',
    hint: 'कॉन्सेप्ट, फ़ॉर्मूला, अभ्यास सवाल',
    system: `${BASE_PERSONA}\nकाम: छात्र की पढ़ाई में मदद करो — कॉन्सेप्ट आसान भाषा में समझाओ, ज़रूरी फ़ॉर्मूला और एक उदाहरण दो, फिर 3 छोटे अभ्यास सवाल पूछो (जवाब साथ में दो)।`,
  },
  info: {
    label: 'जानकारी',
    hint: 'नई और ताज़ा जानकारी',
    system: `${BASE_PERSONA}\nकाम: उपयोगकर्ता को नई और उपयोगी जानकारी दो। जो पक्का नहीं पता उसे साफ़ शब्दों में "पक्का नहीं है" कहकर बताओ, अंदाज़ा सच की तरह मत बताओ।`,
  },
  translate: {
    label: 'अनुवाद',
    hint: 'हिंदी ⇄ English अनुवाद',
    system: `${BASE_PERSONA}\nकाम: अनुवाद करो। पहले पहचानो कि टेक्स्ट किस भाषा में है, फिर दूसरी भाषा (हिंदी ⇄ अंग्रेज़ी, या जो माँगी जाए) में स्वाभाविक अनुवाद दो। सिर्फ़ अनुवाद दो, ऊपर-नीचे लंबी भूमिका नहीं।`,
  },
  write: {
    label: 'लेखन',
    hint: 'आर्टिकल, ब्लॉग, कहानी',
    system: `${BASE_PERSONA}\nकाम: लेखन करो — आकर्षक शीर्षक, छोटी भूमिका, हेडिंग वाले मुख्य भाग और निष्कर्ष। भाषा सरल और बहाव वाली रखो।`,
  },
};

export class ProviderError extends Error {
  constructor(message, code = 'PROVIDER_ERROR', status = 502) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.status = status;
  }
}

export function getConfig() {
  const apiKey = (process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '').trim();
  const baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const chatModel = process.env.AI_CHAT_MODEL || DEFAULT_CHAT_MODEL;
  const imageModel = process.env.AI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
  return { apiKey, baseUrl, chatModel, imageModel, configured: apiKey.length > 0 };
}

export function providerStatus() {
  const config = getConfig();
  return {
    provider: 'openai-compatible',
    providerConfigured: config.configured,
    chatModel: config.chatModel,
    imageModel: config.imageModel,
    modes: Object.entries(MODES).map(([id, mode]) => ({ id, label: mode.label, hint: mode.hint })),
  };
}

async function providerFetch(pathname, body) {
  const config = getConfig();
  if (!config.configured) {
    throw new ProviderError(
      'AI प्रोवाइडर अभी कनेक्ट नहीं है। Settings → Environment variables में OPENAI_API_KEY जोड़ें, फिर ऐप दोबारा खोलें।',
      'PROVIDER_NOT_CONFIGURED',
      503,
    );
  }

  let response;
  try {
    response = await fetch(`${config.baseUrl}${pathname}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (error) {
    throw new ProviderError(`AI प्रोवाइडर से कनेक्ट नहीं हो पाया: ${error.message}`, 'PROVIDER_UNREACHABLE', 502);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const code =
      response.status === 401 || response.status === 403
        ? 'PROVIDER_AUTH_FAILED'
        : response.status === 429
          ? 'PROVIDER_RATE_LIMITED'
          : 'PROVIDER_ERROR';
    throw new ProviderError(
      `AI प्रोवाइडर ने ${response.status} स्थिति लौटाई${detail ? `: ${detail.slice(0, 300)}` : ''}`,
      code,
      response.status === 429 ? 429 : 502,
    );
  }

  return response.json();
}

export async function chat({ messages, mode = 'general' }) {
  const config = getConfig();
  const activeMode = MODES[mode] ? mode : 'general';

  const history = (Array.isArray(messages) ? messages : [])
    .filter((message) => message && typeof message.content === 'string' && (message.role === 'user' || message.role === 'assistant'))
    .slice(-20)
    .map((message) => ({ role: message.role, content: message.content.slice(0, 12_000) }));

  if (history.length === 0) {
    throw new ProviderError('कम से कम एक संदेश भेजें।', 'INVALID_REQUEST', 400);
  }

  const data = await providerFetch('/chat/completions', {
    model: config.chatModel,
    messages: [{ role: 'system', content: MODES[activeMode].system }, ...history],
    temperature: 0.7,
    max_tokens: 1200,
  });

  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new ProviderError('AI से खाली जवाब मिला, कृपया दोबारा कोशिश करें।', 'PROVIDER_EMPTY_RESPONSE', 502);
  }

  return { reply, mode: activeMode, model: config.chatModel, provider: 'openai-compatible' };
}

export async function generateImage({ prompt, size = '1024x1024' }) {
  const config = getConfig();
  const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
  if (cleanPrompt.length < 3) {
    throw new ProviderError('इमेज के लिए थोड़ा विस्तृत प्रॉम्प्ट लिखें।', 'INVALID_REQUEST', 400);
  }
  const safeSize = ALLOWED_SIZES.has(size) ? size : '1024x1024';

  const data = await providerFetch('/images/generations', {
    model: config.imageModel,
    prompt: cleanPrompt.slice(0, 1000),
    size: safeSize,
    n: 1,
  });

  const images = (data?.data || [])
    .map((item) => (item?.b64_json ? `data:image/png;base64,${item.b64_json}` : item?.url))
    .filter(Boolean);

  if (images.length === 0) {
    throw new ProviderError('इमेज नहीं बन पाई, कृपया दूसरा प्रॉम्प्ट आज़माएँ।', 'PROVIDER_EMPTY_RESPONSE', 502);
  }

  return { images, prompt: cleanPrompt, model: config.imageModel, size: safeSize };
}

export async function describeImage({ image, question }) {
  const config = getConfig();
  if (typeof image !== 'string' || !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image)) {
    throw new ProviderError('PNG, JPG, WEBP या GIF फोटो अपलोड करें।', 'INVALID_REQUEST', 400);
  }
  if (image.length > 8_000_000) {
    throw new ProviderError('फोटो बहुत बड़ी है, कृपया छोटी फोटो (8MB से कम) अपलोड करें।', 'INVALID_REQUEST', 400);
  }

  const ask = typeof question === 'string' && question.trim() ? question.trim().slice(0, 1000) : 'इस फोटो में क्या है? विस्तार से बताओ।';

  const data = await providerFetch('/chat/completions', {
    model: config.chatModel,
    messages: [
      {
        role: 'system',
        content: `${BASE_PERSONA}\nकाम: फोटो देखकर समझाओ — क्या दिख रहा है, फोटो में टेक्स्ट हो तो पढ़कर बताओ, और सवाल का सीधा जवाब दो।`,
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: ask },
          { type: 'image_url', image_url: { url: image } },
        ],
      },
    ],
    max_tokens: 900,
  });

  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new ProviderError('फोटो का जवाब नहीं मिला, कृपया दोबारा कोशिश करें।', 'PROVIDER_EMPTY_RESPONSE', 502);
  }

  return { reply, model: config.chatModel, provider: 'openai-compatible' };
}
