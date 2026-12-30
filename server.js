import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

app.use(express.json({ limit: "12mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = Number(process.env.PORT || 3000);
const MODEL = process.env.OPENAI_MODEL || "gpt-6.3-astra";

function requireApiKey(res) {
  if (!process.env.OPENAI_API_KEY) {
    res.status(503).json({
      error: "Falta configurar OPENAI_API_KEY en el servidor."
    });
    return false;
  }
  return true;
}

async function askOpenAI(input, instructions) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: MODEL,
      store: false,
      instructions,
      input
    })
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data?.error?.message || `Error de OpenAI (${response.status})`;
    throw new Error(message);
  }

  const answer = (data.output || [])
    .filter(item => item.type === "message")
    .flatMap(item => item.content || [])
    .filter(part => part.type === "output_text")
    .map(part => part.text)
    .join("\n")
    .trim();

  if (!answer) throw new Error("La IA no ha devuelto texto. Inténtalo otra vez.");
  return answer;
}

app.get("/api/status", (_req, res) => {
  res.json({ ok: true, configured: Boolean(process.env.OPENAI_API_KEY) });
});

app.post("/api/analyze", async (req, res) => {
  if (!requireApiKey(res)) return;

  const { image } = req.body || {};
  if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(image)) {
    return res.status(400).json({ error: "Selecciona una imagen JPG, PNG o WEBP." });
  }
  if (image.length > 10 * 1024 * 1024) {
    return res.status(413).json({ error: "La imagen es demasiado grande. Prueba con una foto más pequeña." });
  }

  const instructions = [
    "Eres el asistente de análisis visual de FoodScanAI PRO 2.0.",
    "Analiza solo lo que realmente se vea en la fotografía.",
    "Identifica el alimento con cuidado. Distingue naranja, mandarina y pomelo; si no puedes diferenciarlos, indica que la identificación es probable.",
    "Evalúa únicamente señales externas visibles de maduración y moho. No afirmes que un alimento es seguro para comer ni que está libre de contaminación interna.",
    "Responde SIEMPRE en español y de forma muy breve, exactamente con estos campos:",
    "Alimento: ...",
    "Maduración: ...",
    "Moho: ...",
    "Estado visual: ...",
    "Conclusión: ...",
    "Si la imagen no muestra claramente un alimento, dilo y no inventes un resultado.",
    "Usa 'No se aprecia' cuando no haya evidencia visual suficiente."
  ].join("\n");

  try {
    const answer = await askOpenAI([{
      role: "user",
      content: [
        { type: "input_text", text: "Analiza este alimento y devuelve el informe breve solicitado." },
        { type: "input_image", image_url: image, detail: "high" }
      ]
    }], instructions);

    res.json({ analysis: answer });
  } catch (error) {
    console.error("Error en /api/analyze:", error.message);
    res.status(502).json({ error: error.message || "No se pudo analizar la imagen." });
  }
});

app.post("/api/chat", async (req, res) => {
  if (!requireApiKey(res)) return;

  const { message, analysis, history } = req.body || {};
  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Escribe un mensaje." });
  }
  if (message.length > 2000) {
    return res.status(400).json({ error: "El mensaje es demasiado largo." });
  }

  const safeHistory = Array.isArray(history)
    ? history.slice(-8).filter(m =>
        m && ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string"
      ).map(m => ({ role: m.role, content: m.content.slice(0, 1500) }))
    : [];

  const context = analysis && typeof analysis === "string"
    ? `Último análisis de FoodScanAI:\n${analysis.slice(0, 3000)}`
    : "Todavía no hay ningún análisis de alimento.";

  const instructions = [
    "Eres el chat de FoodScanAI PRO 2.0. Responde en español, claro y breve.",
    "El análisis y el chat están conectados: usa el último análisis como contexto sin pedir al usuario que repita el alimento.",
    "Puedes responder dudas sobre el alimento, maduración, señales visibles de moho y recetas.",
    "No asegures que un alimento es seguro para consumir basándote solo en una foto. Si hay moho o deterioro, recomienda no probarlo y pedir ayuda a un adulto.",
    "No inventes datos nutricionales exactos. Si das una estimación, indícalo.",
    context
  ].join("\n\n");

  const input = [
    ...safeHistory,
    { role: "user", content: message.trim() }
  ];

  try {
    const answer = await askOpenAI(input, instructions);
    res.json({ answer });
  } catch (error) {
    console.error("Error en /api/chat:", error.message);
    res.status(502).json({ error: error.message || "No se pudo responder al chat." });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`FoodScanAI PRO 2.0 disponible en http://localhost:${PORT}`);
});
