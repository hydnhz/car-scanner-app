const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const snapshotPreview = document.getElementById('snapshot-preview');
const captureBtn = document.getElementById('capture-btn');
const resetBtn = document.getElementById('reset-btn');
const resultCard = document.getElementById('result-card');
const loader = document.getElementById('loader');
const resultContent = document.getElementById('result-content');
const carTitle = document.getElementById('car-title');
const carDetails = document.getElementById('car-details');

// Settings / API Key
const settingsBtn = document.getElementById('settings-btn');
const apiModal = document.getElementById('api-modal');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-key-btn');

let apiKey = localStorage.getItem('gemini_api_key') || '';

// Kamera starten (Rückkamera bevorzugen)
async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false
        });
        video.srcObject = stream;
    } catch (err) {
        alert('Kamerazugriff verweigert oder nicht verfügbar. Bitte HTTPS verwenden.');
        console.error(err);
    }
}

// Schnappschuss erstellen & analysieren
captureBtn.addEventListener('click', async () => {
    if (!apiKey) {
        apiModal.classList.remove('hidden');
        return;
    }

    // Bild auf Canvas zeichnen (auf max. 1024px skalieren für schnelle Übertragung)
    const scale = Math.min(1, 1024 / video.videoWidth);
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64Image = dataUrl.split(',')[1];

    // UI umschalten
    snapshotPreview.src = dataUrl;
    snapshotPreview.classList.remove('hidden');
    video.classList.add('hidden');
    captureBtn.classList.add('hidden');
    resetBtn.classList.remove('hidden');

    resultCard.classList.remove('hidden');
    loader.classList.remove('hidden');
    resultContent.classList.add('hidden');

    await identifyCar(base64Image);
});

// Anfrage an Gemini Vision API senden
async function identifyCar(base64Image) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

    const prompt = `Analysiere dieses Bild und identifiziere das Hauptfahrzeug. 
Antworte ausschließlich im folgenden JSON-Format ohne Markdown-Codeblöcke:
{
  "marke_modell": "Marke und Modell (z.B. BMW 3er Touring)",
  "details": "Baureihe, geschätztes Baujahr (z.B. G21, ca. 2020–2023) und markante Ausstattungsmerkmale in einem kurzen Satz."
}
Falls kein Auto erkennbar ist, schreibe bei marke_modell "Kein Fahrzeug erkannt".`;

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [
                        { text: prompt },
                        { inline_data: { mime_type: 'image/jpeg', data: base64Image } }
                    ]
                }]
            })
        });

        const data = await response.json();
        if (data.error) throw new Error(data.error.message);

        const rawText = data.candidates[0].content.parts[0].text.trim();
        const cleanedJson = rawText.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleanedJson);

        carTitle.textContent = parsed.marke_modell;
        carDetails.textContent = parsed.details;
    } catch (error) {
        carTitle.textContent = 'Fehler bei der Analyse';
        carDetails.textContent = error.message;
    } finally {
        loader.classList.add('hidden');
        resultContent.classList.remove('hidden');
    }
}

// Zurücksetzen für nächstes Foto
resetBtn.addEventListener('click', () => {
    snapshotPreview.classList.add('hidden');
    video.classList.remove('hidden');
    resetBtn.classList.add('hidden');
    captureBtn.classList.remove('hidden');
    resultCard.classList.add('hidden');
});

// Modal-Logik
settingsBtn.addEventListener('click', () => {
    apiKeyInput.value = apiKey;
    apiModal.classList.remove('hidden');
});

saveKeyBtn.addEventListener('click', () => {
    apiKey = apiKeyInput.value.trim();
    localStorage.setItem('gemini_api_key', apiKey);
    apiModal.classList.add('hidden');
});

// App initialisieren
if (!apiKey) apiModal.classList.remove('hidden');
startCamera();
