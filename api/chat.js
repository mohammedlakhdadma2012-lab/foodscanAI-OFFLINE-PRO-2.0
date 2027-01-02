const MODEL = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";
const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

function cors(req, res) {
  res.setHeader("Access-Control-Allow-Origin", process.env.ALLOWED_ORIGIN || "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "Falta configurar GROQ_API_KEY en Vercel." });

  const message = req.body?.message;
  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Escribe una pregunta." });
  }
  if (message.length > 2000) {
    return res.status(400).json({ error: "La pregunta no puede superar los 2000 caracteres." });
  }

  try {
    const upstream = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.5,
        max_tokens: 900,
        messages: [
          { role: "system", content: "Eres el asistente de FoodScanAI. Responde en español, de forma clara y breve. Ayuda con identificación general de alimentos, maduración, señales visibles de deterioro y recetas. No garantices que un alimento sea seguro basándote solo en una descripción o foto." },
          { role: "user", content: message.trim() }
        ]
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data.error?.message || "El proveedor de IA rechazó la petición. Comprueba GROQ_MODEL." });
    }
    const reply = data.choices?.[0]?.message?.content;
    if (!reply) return res.status(502).json({ error: "La IA devolvió una respuesta vacía." });
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(500).json({ error: "No se pudo conectar con el servicio de IA: " + error.message });
  }
}
