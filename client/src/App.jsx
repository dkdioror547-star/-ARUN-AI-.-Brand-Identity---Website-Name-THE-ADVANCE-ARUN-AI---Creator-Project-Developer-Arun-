import { useCallback, useEffect, useRef, useState } from 'react';

const MODE_CHIPS = [
  { id: 'general', label: 'चैट', icon: '💬', hint: 'कोई भी सवाल पूछें' },
  { id: 'study', label: 'पढ़ाई', icon: '📚', hint: 'कॉन्सेप्ट, फ़ॉर्मूला, अभ्यास सवाल' },
  { id: 'info', label: 'जानकारी', icon: '🧭', hint: 'नई और ताज़ा जानकारी' },
  { id: 'translate', label: 'अनुवाद', icon: '🌐', hint: 'हिंदी ⇄ English अनुवाद' },
  { id: 'write', label: 'लेखन', icon: '✍️', hint: 'आर्टिकल, ब्लॉग, कहानी' },
];

const QUICK_PROMPTS = {
  general: ['AI क्या है, आसान भाषा में समझाओ', 'मेरे लिए एक दिन का टाइम टेबल बनाओ', 'इंटरव्यू की तैयारी कैसे करूँ?'],
  study: ['फ़ोटोसिंथेसिस क्या है?', 'पाइथागोरस प्रमेय उदाहरण के साथ समझाओ', 'Class 10 का विज्ञान सारांश दो'],
  info: ['आज की बड़ी खबरें क्या हैं?', 'नई टेक्नोलॉजी के 5 ट्रेंड बताओ', 'AI करियर के लिए क्या सीखूँ?'],
  translate: ['नमस्ते, आप कैसे हैं? — translate to English', 'Good morning everyone — हिंदी में करो', 'यह वाक्य अंग्रेज़ी में लिखो: मैं कल स्कूल जाऊँगा'],
  write: ['"AI और पढ़ाई" पर 300 शब्द का आर्टिकल लिखो', 'मेरे ब्लॉग के लिए शानदार शीर्षक सुझाओ', 'एक छोटी प्रेरणादायक कहानी लिखो'],
};

const IMAGE_IDEAS = [
  'भारत के गाँव में सुबह की रोशनी, सिनेमैटिक',
  'एक उड़ता हुआ रोबोट, नियॉन शहर, 4K',
  'पहाड़ों पर बादल, वॉटरकलर पेंटिंग',
];

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error?.message || `अनुरोध विफल (${response.status})`);
    error.code = data?.error?.code;
    throw error;
  }
  return data;
}

function speak(text) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 700));
  utterance.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-US';
  window.speechSynthesis.speak(utterance);
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" role="img">
        <defs>
          <linearGradient id="brandGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8b6cff" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="21" fill="none" stroke="url(#brandGrad)" strokeWidth="2.5" opacity="0.7" />
        <path d="M15 33 24 14l9 19" fill="none" stroke="url(#brandGrad)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M19 27h10" stroke="url(#brandGrad)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function ChatPanel({ onNeedKey }) {
  const [mode, setMode] = useState('general');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'नमस्ते! मैं THE ADVANCE ARUN AI हूँ 👋\nपढ़ाई, अनुवाद, लेखन या किसी भी सवाल में मदद चाहिए? ऊपर से मोड चुनें और नीचे लिखें — माइक बटन से आवाज़ में भी पूछ सकते हैं।',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  useEffect(() => {
    const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
    if (!Recognition) return;
    setVoiceSupported(true);
    const recognition = new Recognition();
    recognition.lang = 'hi-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) transcript += event.results[i][0].transcript;
      setInput(transcript.trim());
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
  }, []);

  const toggleVoice = () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    if (listening) {
      recognition.stop();
      setListening(false);
      return;
    }
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const send = useCallback(
    async (text) => {
      const content = (text ?? input).trim();
      if (!content || busy) return;
      setError('');
      const nextMessages = [...messages, { role: 'user', content }];
      setMessages(nextMessages);
      setInput('');
      setBusy(true);
      try {
        const data = await postJson('/api/chat', { messages: nextMessages.slice(-12), mode });
        setMessages((current) => [...current, { role: 'assistant', content: data.reply }]);
      } catch (err) {
        if (err.code === 'PROVIDER_NOT_CONFIGURED') onNeedKey();
        setError(err.message);
      } finally {
        setBusy(false);
      }
    },
    [busy, input, messages, mode, onNeedKey],
  );

  const onKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const activeMode = MODE_CHIPS.find((chip) => chip.id === mode) ?? MODE_CHIPS[0];

  return (
    <section className="panel" aria-label="चैट">
      <div className="mode-row" role="tablist" aria-label="AI मोड">
        {MODE_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            role="tab"
            aria-selected={mode === chip.id}
            className={`mode-chip ${mode === chip.id ? 'is-active' : ''}`}
            onClick={() => setMode(chip.id)}
            title={chip.hint}
          >
            <span aria-hidden="true">{chip.icon}</span> {chip.label}
          </button>
        ))}
      </div>

      <div className="chat-scroll" data-testid="chat-scroll">
        {messages.map((message, index) => (
          <article key={`${message.role}-${index}`} className={`bubble ${message.role}`}>
            <span className="bubble-role">{message.role === 'user' ? 'आप' : 'THE ADVANCE ARUN AI'}</span>
            <p>{message.content}</p>
            {message.role === 'assistant' && index > 0 && (
              <button type="button" className="speak-btn" onClick={() => speak(message.content)} aria-label="जवाब सुनें">
                🔊 सुनें
              </button>
            )}
          </article>
        ))}
        {busy && (
          <article className="bubble assistant is-loading">
            <span className="bubble-role">THE ADVANCE ARUN AI</span>
            <p className="typing">
              <span />
              <span />
              <span />
            </p>
          </article>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <div className="quick-row">
        {(QUICK_PROMPTS[mode] || QUICK_PROMPTS.general).map((prompt) => (
          <button key={prompt} type="button" className="quick-chip" onClick={() => send(prompt)} disabled={busy}>
            {prompt}
          </button>
        ))}
      </div>

      <div className="composer">
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          placeholder={`${activeMode.label} मोड — अपना सवाल लिखें या माइक दबाकर बोलें…`}
          aria-label="अपना सवाल लिखें"
        />
        <div className="composer-actions">
          <button
            type="button"
            className={`icon-btn ${listening ? 'is-recording' : ''}`}
            onClick={toggleVoice}
            disabled={!voiceSupported}
            title={voiceSupported ? 'आवाज़ से पूछें' : 'इस ब्राउज़र में आवाज़ सुविधा उपलब्ध नहीं है'}
            aria-label="आवाज़ से पूछें"
          >
            {listening ? '⏹' : '🎙'}
          </button>
          <button type="button" className="send-btn" onClick={() => send()} disabled={busy || !input.trim()}>
            {busy ? 'सोच रहा है…' : 'भेजें ➤'}
          </button>
        </div>
      </div>
      {!voiceSupported && <p className="hint">आवाज़ इनपुट के लिए Chrome या Edge ब्राउज़र इस्तेमाल करें।</p>}
    </section>
  );
}

function ImagePanel({ onNeedKey }) {
  const [prompt, setPrompt] = useState('');
  const [images, setImages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    if (busy || prompt.trim().length < 3) return;
    setBusy(true);
    setError('');
    try {
      const data = await postJson('/api/image', { prompt: prompt.trim() });
      setImages(data.images ?? []);
    } catch (err) {
      if (err.code === 'PROVIDER_NOT_CONFIGURED') onNeedKey();
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" aria-label="इमेज जनरेशन">
      <h2 className="panel-title">🎨 इमेज स्टूडियो</h2>
      <p className="panel-sub">अपने शब्दों में सोच लिखें — AI उसका चित्र बना देगा।</p>
      <textarea
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        rows={3}
        placeholder="जैसे: हिमालय पर सूर्योदय, सिनेमैटिक लाइटिंग, 4K"
        aria-label="इमेज प्रॉम्प्ट"
      />
      <div className="quick-row">
        {IMAGE_IDEAS.map((idea) => (
          <button key={idea} type="button" className="quick-chip" onClick={() => setPrompt(idea)}>
            {idea}
          </button>
        ))}
      </div>
      <button type="button" className="send-btn wide" onClick={generate} disabled={busy || prompt.trim().length < 3}>
        {busy ? 'इमेज बन रही है…' : 'इमेज बनाएँ ✨'}
      </button>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="image-grid">
        {images.map((src, index) => (
          <figure key={`${src.slice(0, 24)}-${index}`} className="image-card">
            <img src={src} alt={prompt || 'AI द्वारा बनाई गई इमेज'} />
            <a href={src} download={`arun-ai-${index + 1}.png`} className="download">
              ⬇ डाउनलोड
            </a>
          </figure>
        ))}
      </div>
    </section>
  );
}

function VisionPanel({ onNeedKey }) {
  const [image, setImage] = useState('');
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('कृपया इमेज फ़ाइल चुनें।');
      return;
    }
    setError('');
    setReply('');
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const ask = async () => {
    if (!image || busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await postJson('/api/vision', { image, question: question.trim() });
      setReply(data.reply);
    } catch (err) {
      if (err.code === 'PROVIDER_NOT_CONFIGURED') onNeedKey();
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" aria-label="फोटो समझें">
      <h2 className="panel-title">📷 फोटो समझें</h2>
      <p className="panel-sub">फोटो अपलोड करें — AI उसे देखकर बताएगा कि उसमें क्या है।</p>
      <label className="drop-zone">
        <input type="file" accept="image/*" onChange={onFile} aria-label="फोटो चुनें" />
        {image ? <img src={image} alt="अपलोड की गई फोटो" /> : <span>फोटो चुनने के लिए क्लिक करें 📁</span>}
      </label>
      <input
        type="text"
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        placeholder="इस फोटो के बारे में क्या जानना है? (खाली छोड़ सकते हैं)"
        aria-label="फोटो के बारे में सवाल"
      />
      <button type="button" className="send-btn wide" onClick={ask} disabled={!image || busy}>
        {busy ? 'फोटो देख रहा है…' : 'फोटो समझाओ 🔍'}
      </button>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {reply && (
        <article className="bubble assistant">
          <span className="bubble-role">THE ADVANCE ARUN AI</span>
          <p>{reply}</p>
          <button type="button" className="speak-btn" onClick={() => speak(reply)}>
            🔊 सुनें
          </button>
        </article>
      )}
    </section>
  );
}

export default function App() {
  const [tab, setTab] = useState('chat');
  const [health, setHealth] = useState(null);
  const [keyNeeded, setKeyNeeded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled) setHealth(data);
      })
      .catch(() => {
        if (!cancelled) setHealth({ status: 'offline' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const onNeedKey = useCallback(() => setKeyNeeded(true), []);
  const providerReady = Boolean(health?.providerConfigured) && !keyNeeded;

  return (
    <div className="app-shell">
      <div className="aurora" aria-hidden="true" />

      <header className="site-header">
        <div className="brand">
          <BrandMark />
          <div>
            <h1>THE ADVANCE ARUN AI</h1>
            <p className="tagline">आपका स्मार्ट AI असिस्टेंट · by Arun Shakyavanshi</p>
          </div>
        </div>
        <span className={`status-pill ${providerReady ? 'is-online' : 'is-offline'}`}>
          <span className="dot" />
          {health === null ? 'जाँच हो रही है…' : providerReady ? 'AI कनेक्टेड' : 'API key चाहिए'}
        </span>
      </header>

      <main>
        <section className="hero">
          <p className="eyebrow">सवाल · पढ़ाई · अनुवाद · लेखन · इमेज · आवाज़</p>
          <h2>
            हर सवाल का जवाब, <span className="grad-text">एक ही जगह</span>
          </h2>
          <p className="hero-sub">
            THE ADVANCE ARUN AI हिंदी, हिंग्लिश और अंग्रेज़ी में जवाब देता है — पढ़ाई समझाए, भाषा बदले, आर्टिकल लिखे, इमेज बनाए और
            फोटो देखकर बताए कि उसमें क्या है।
          </p>
        </section>

        {!providerReady && health !== null && (
          <div className="setup-note" role="status">
            <strong>AI प्रोवाइडर सेट नहीं है।</strong>
            <span>
              ऐप का पूरा इंटरफ़ेस तैयार है, लेकिन जवाब देने के लिए Settings → Environment variables में{' '}
              <code>OPENAI_API_KEY</code> जोड़ें और ऐप दोबारा खोलें। तब तक सभी AI बटन त्रुटि संदेश दिखाएँगे।
            </span>
          </div>
        )}

        <nav className="tab-row" aria-label="सुविधाएँ">
          <button type="button" className={tab === 'chat' ? 'is-active' : ''} onClick={() => setTab('chat')}>
            💬 AI चैट
          </button>
          <button type="button" className={tab === 'image' ? 'is-active' : ''} onClick={() => setTab('image')}>
            🎨 इमेज बनाएँ
          </button>
          <button type="button" className={tab === 'vision' ? 'is-active' : ''} onClick={() => setTab('vision')}>
            📷 फोटो समझें
          </button>
        </nav>

        {tab === 'chat' && <ChatPanel onNeedKey={onNeedKey} />}
        {tab === 'image' && <ImagePanel onNeedKey={onNeedKey} />}
        {tab === 'vision' && <VisionPanel onNeedKey={onNeedKey} />}
      </main>

      <footer className="site-footer">
        <p>© {new Date().getFullYear()} THE ADVANCE ARUN AI · Creator &amp; Developer: Arun Shakyavanshi</p>
        <p className="muted">AI जवाब गलत भी हो सकते हैं — ज़रूरी जानकारी खुद जाँच लें।</p>
      </footer>
    </div>
  );
}
