#
<div class="voice-assistant">
  <h2>🎙️ Arun AI Voice Assistant</h2>

  <button id="micBtn" onclick="startListening()">
    🎤 बोलकर पूछें
  </button>

  <p id="voiceStatus">माइक दबाकर अपना सवाल पूछें</p>

  <div id="userQuestion"></div>
  <div id="aiAnswer"></div>

  <button onclick="speakAnswer()">🔊 जवाब सुनें</button>
  <button onclick="stopSpeaking()">⏹️ रोकें</button>
</div>

<script>
const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

let recognition;
let currentAnswer = "";

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "hi-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    document.getElementById("voiceStatus").innerText =
      "🎤 सुन रहा हूँ...";
  };

  recognition.onresult = async (event) => {
    const question = event.results[0][0].transcript;

    document.getElementById("userQuestion").innerText =
      "आपका सवाल: " + question;

    document.getElementById("voiceStatus").innerText =
      "AI जवाब तैयार कर रहा है...";

    await askArunAI(question);
  };

  recognition.onerror = () => {
    document.getElementById("voiceStatus").innerText =
      "माइक में समस्या है। दोबारा कोशिश करें।";
  };
}

function startListening() {
  if (!recognition) {
    alert("कृपया Chrome ब्राउज़र इस्तेमाल करें।");
    return;
  }

  window.speechSynthesis.cancel();
  recognition.start();
}

async function askArunAI(question) {
  try {
    // अपने मौजूदा AI backend API को यहां जोड़ें।
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: question })
    });

    if (!response.ok) throw new Error("AI API Error");

    const data = await response.json();

    currentAnswer = data.answer || data.response;

    document.getElementById("aiAnswer").innerText =
      "Arun AI: " + currentAnswer;

    document.getElementById("voiceStatus").innerText =
      "जवाब तैयार है!";

    speakAnswer();

  } catch (error) {
    document.getElementById("voiceStatus").innerText =
      "AI सर्वर से कनेक्शन नहीं हो पाया।";
  }
}

function speakAnswer() {
  if (!currentAnswer) return;

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(currentAnswer);

  speech.lang = "hi-IN";
  speech.rate = 1.15;
  speech.pitch = 1;
  speech.volume = 1;

  window.speechSynthesis.speak(speech);
}

function stopSpeaking() {
  window.speechSynthesis.cancel();
}
</script -ARUN-AI-.-Brand-Identity---Website-Name-THE-ADVANCE-ARUN-AI---Creator-Project-Developer-Arun-
THE ADVANCE ARUN AI एक आधुनिक कृत्रिम बुद्धिमत्ता (AI) आधारित स्मार्ट असिस्टेंट है, जिसे Arun Shakyavanshi द्वारा विकसित किया गया है। यह सवालों के जवाब देने, पढ़ाई में सहायता करने, नई जानकारी प्रदान करने, तस्वीरें बनाने, फोटो समझने, भाषाओं का अनुवाद करने, लेख लिखने और आवाज़ के माध्यम से बातचीत करने में सहायता करता है। इसका उद्देश्य AI 
