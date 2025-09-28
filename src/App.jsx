import { useState, useRef } from "react";
import "./App.css";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

function App() {
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [crop, setCrop] = useState("");
  const [season, setSeason] = useState("");
  const [language, setLanguage] = useState("ml-IN");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const recognitionRef = useRef(null);

  // ------------------ IMAGE UPLOAD ------------------
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setImage(null);
      setPreviewUrl(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      alert("Please upload a valid image.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      alert("File too large! Please upload below 6MB.");
      return;
    }
    setImage(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  // ------------------ VOICE INPUT ------------------
  const handleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("❌ Voice input not supported in this browser.");
      return;
    }

    if (!recognitionRef.current) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.interimResults = false;
      recognitionRef.current.maxAlternatives = 1;
    }

    recognitionRef.current.lang = language;
    recognitionRef.current.start();

    recognitionRef.current.onresult = (event) => {
      const text = event.results[0][0].transcript;
      setQuery((prev) => (prev ? prev + "\n" + text : text));
    };

    recognitionRef.current.onerror = (err) => {
      console.error("Speech recognition error:", err);
      alert("Voice recognition failed.");
    };
  };

  // ------------------ SUBMIT ------------------
  async function handleAsk() {
    if (!query.trim() && !image) {
      alert("Please enter a query or upload an image.");
      return;
    }

    setLoading(true);
    setResponse("");

    try {
      let imageBase64 = null;
      if (image) {
        imageBase64 = await convertFileToBase64(image);
      }

      // Stronger system instruction
      const systemInstruction =
        language === "ml-IN"
          ? "You are a friendly agricultural officer. Always reply only in Malayalam, never in English."
          : "You are a friendly agricultural officer. Always reply only in English, never in Malayalam.";

      const payload = {
        systemInstruction,
        userContext: { location, crop, season, language },
        userQuery: query,
        image: imageBase64
          ? { mimeType: image.type, data: imageBase64, name: image.name }
          : null,
      };

      const resp = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: JSON.stringify(payload) }],
            },
          ],
        }),
      });

      const data = await resp.json();
      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        "No response received.";
      setResponse(text);
    } catch (err) {
      console.error(err);
      setResponse("❌ Error fetching response. Check console.");
    } finally {
      setLoading(false);
    }
  }

  // ------------------ RESET ------------------
  function resetForm() {
    setQuery("");
    setLocation("");
    setCrop("");
    setSeason("");
    setLanguage("ml-IN");
    setResponse("");
    setImage(null);
    setPreviewUrl(null);
    window.speechSynthesis.cancel();
  }

  // ------------------ UTIL ------------------
  function convertFileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // ------------------ TEXT TO SPEECH ------------------
  const detectLangFromText = (text) => {
    return /[\u0D00-\u0D7F]/.test(text) ? "ml-IN" : "en-IN";
  };

  const handleSpeak = () => {
    if (!response) {
      alert("No response to speak!");
      return;
    }
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(response);
    utterance.lang = detectLangFromText(response); // ✅ auto-detect from response text
    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  };

  const handleStop = () => {
    window.speechSynthesis.cancel();
  };

  return (
    <main className="container mx-auto p-6 md:p-10 bg-white rounded-2xl shadow-2xl border border-gray-100 max-w-4xl">
      <header className="text-center mb-6">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-emerald-700 tracking-tight">
          🌱 Digital Krishi Officer
        </h1>
        <p className="mt-2 text-md sm:text-lg text-gray-600 max-w-2xl mx-auto">
          Ask in Malayalam or English. Upload a photo and get farming advice.
        </p>
      </header>

      {/* Inputs */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
            className="w-full rounded-lg border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 p-2 border"
          />
          <input
            type="text"
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
            placeholder="Crop"
            className="w-full rounded-lg border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 p-2 border"
          />
          <input
            type="text"
            value={season}
            onChange={(e) => setSeason(e.target.value)}
            placeholder="Season"
            className="w-full rounded-lg border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 p-2 border"
          />
        </div>

        <div className="flex items-center gap-3">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-md border p-2"
          >
            <option value="ml-IN">മലയാളം (Malayalam)</option>
            <option value="en-IN">English</option>
          </select>
          <button
            type="button"
            onClick={handleVoiceInput}
            className="ml-auto bg-emerald-600 text-white px-3 py-2 rounded-md hover:bg-emerald-700"
          >
            🎤 Voice Input
          </button>
        </div>

        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows="4"
          placeholder="Type your farming question..."
          className="w-full rounded-lg border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 p-3 border"
        ></textarea>

        {/* Image Upload */}
        <div>
          <label className="block text-sm font-medium text-gray-700">
            Upload Image (optional)
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="mt-1 block w-full text-sm text-gray-600"
          />
          {previewUrl && (
            <div className="mt-4 max-w-sm mx-auto rounded-lg overflow-hidden shadow-lg border border-gray-200">
              <img src={previewUrl} alt="Preview" className="w-full h-auto" />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <button
            onClick={handleAsk}
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg transition transform hover:scale-105 duration-300"
          >
            🌿 Ask
          </button>
          <button
            onClick={resetForm}
            className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-3 px-6 rounded-xl shadow-lg transition transform hover:scale-105 duration-300"
          >
            ♻️ Reset
          </button>
          <button
            onClick={handleSpeak}
            disabled={!response}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg transition transform hover:scale-105 duration-300"
          >
            🔊 Read
          </button>
          <button
            onClick={handleStop}
            className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg transition transform hover:scale-105 duration-300"
          >
            🔇 Stop
          </button>
        </div>
      </section>

      {/* Response */}
      <section className="mt-8">
        {loading && <p className="text-gray-600">Analyzing your query...</p>}
        {response && (
          <div className="fade-in bg-emerald-50 border border-emerald-200 p-6 rounded-xl text-gray-800 leading-relaxed shadow-inner whitespace-pre-line">
            {response}
          </div>
        )}
      </section>
    </main>
  );
}

export default App;
