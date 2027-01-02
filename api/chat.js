const MODEL = process.env.GROQ_CHAT_MODEL || "qwen/qwen3-32b";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

function send(res, status, body) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  return res.status(status).json(body);
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return send(res, 405, { error: "Método no permitido." });
  if (!process.env.GROQ_API_KEY) return send(res, 500, { error: "Falta configurar GROQ_API_KEY en Vercel." });

  try {
    const { message, context, history } = req.body || {};
    if (typeof message !== "string" || !message.trim()) return send(res, 400, { error: "Escribe una pregunta." });
    if (message.length > 2000) return send(res, 400, { error: "La pregunta supera los 2000 caracteres." });

    const safeContext = context && typeof context === "object" ? {
      food: context.food,
      condition: context.condition,
      moldDetected: context.moldDetected === true,
      summary: context.summary,
      recipes: Array.isArray(context.recipes) ? context.recipes.slice(0, 4) : []
    } : null;

    const system = `Eres FoodScanAI, un asistente conversacional en español sobre alimentos, análisis visual, nutrición y recetas.
Habla de forma natural, breve y clara. Mantén el contexto del alimento analizado.
CONTEXTO DEL ANÁLISIS ACTUAL:
${safeContext ? JSON.stringify(safeContext) : "Todavía no hay ningún alimento analizado."}
Reglas:
- Si preguntan "¿Qué he analizado?" o parecido, responde usando el campo food del contexto. No digas que no lo sabes si el contexto contiene el alimento.
- Usa el estado y resumen del contexto para responder preguntas sobre el análisis.
- Si moldDetected es true, nunca propongas recetas, formas de aprovecharlo ni consumirlo. Indica que no debe consumirse y que una foto no permite evaluar toda su seguridad.
- Si no hay análisis, dilo claramente y explica que primero deben analizar una foto.
- No inventes resultados, calorías ni datos que no estén disponibles. Distingue estimaciones de certezas.
- Conversa como un chat: responde a lo que la persona pregunta, no repitas siempre el informe entero.`;

    const safeHistory = Array.isArray(history) ? history.slice(-12).filter(m =>
      m && ["user", "assistant"].includes(m.role) && typeof m.content === "string"
    ).map(m => ({ role: m.role, content: m.content.slice(0, 2000) })) : [];

    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.5,
        max_tokens: 700,
        messages: [
          { role: "system", content: system },
          ...safeHistory,
          { role: "user", content: message.trim() }
        ]
      })
    });
    const raw = await response.text();
    let result;
    try { result = JSON.parse(raw); } catch { throw new Error("Respuesta no válida del proveedor de IA."); }
    if (!response.ok) return send(res, response.status, { error: result.error?.message || `Error del proveedor (HTTP ${response.status}).` });
    const reply = result.choices?.[0]?.message?.content;
    if (!reply) throw new Error("La IA no devolvió una respuesta.");
    return send(res, 200, { reply: String(reply).trim() });
  } catch (error) {
    return send(res, 500, { error: error.message || "Error interno del chat." });
  }
}
