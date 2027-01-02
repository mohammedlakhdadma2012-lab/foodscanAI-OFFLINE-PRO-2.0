
const MODEL = "qwen/qwen3.8-27b";
const ALLOWED_ORIGIN = "https://mohammedlakhdadma2012-lab.github.io";

export default async function handler(req, res) {

  const origin = req.headers.origin;

  if (origin === ALLOWED_ORIGIN) {
    res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  }

  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Método no permitido"
    });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Falta configurar GROQ_API_KEY en Vercel"
      });
    }

    const message = req.body?.message;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 2000
    ) {
      return res.status(400).json({
        error: "Escribe una pregunta de hasta 2000 caracteres"
      });
    }

    const history = Array.isArray(req.body.history)
      ? req.body.history.slice(-8)
          .filter(item =>
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 2000)
          }))
      : [];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            {
              role: "system",
              content: "Eres FoodScanAI. Responde en español, de forma clara y útil, sobre frutas, verduras, recetas, ingredientes y conservación. No asegures que un alimento es seguro basándote solo en una foto."
            },
            ...history,
            {
              role: "user",
              content: message.trim()
            }
          ],
          temperature: 0.5,
          max_tokens: 700
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "Error del servicio de IA"
      });
    }

    const reply = data.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return res.status(502).json({
        error: "La IA no devolvió una respuesta"
      });
    }

    return res.status(200).json({
      success: true,
      reply
    });

  } catch (error) {
    console.error("Chat error:", error);

    return res.status(500).json({
      error: "Error de conexión con el servicio de IA"
    });
  }
}

