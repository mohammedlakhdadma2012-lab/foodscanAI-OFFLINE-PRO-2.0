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

  const image = req.body?.image;
  if (typeof image !== "string" || !image.startsWith("data:image/")) {
    return res.status(400).json({ error: "Envía una imagen válida en el campo image." });
  }

  try {
    const upstream = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        max_tokens: 700,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: "Analiza la imagen en español. Identifica el alimento si es posible y describe solo señales visibles de maduración y posible moho. Separa observaciones de incertidumbres. No afirmes que es seguro comerlo solo por una foto. Si no puedes identificarlo, dilo claramente." },
            { type: "image_url", image_url: { url: image } }
          ]
        }]
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data.error?.message || "El proveedor de IA rechazó el análisis. Comprueba el modelo configurado en GROQ_MODEL." });
    }
    const analysis = data.choices?.[0]?.message?.content;
    if (!analysis) return res.status(502).json({ error: "La IA devolvió una respuesta vacía." });
    return res.status(200).json({ analysis });
  } catch (error) {
    return res.status(500).json({ error: "No se pudo conectar con el servicio de IA: " + error.message });
  }
}
