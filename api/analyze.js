const MODEL = process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

function send(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  return res.json(body);
}

function extractJSON(text) {
  const cleaned = text.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("La IA no devolvió un JSON válido.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return send(res, 405, { error: "Método no permitido." });
  if (!process.env.GROQ_API_KEY) return send(res, 500, { error: "Falta configurar GROQ_API_KEY en las variables de entorno de Vercel." });

  try {
    const image = req.body?.image;
    if (typeof image !== "string" || !/^data:image\/(jpeg|jpg|png|webp);base64,/.test(image)) {
      return send(res, 400, { error: "Envía una foto JPG, PNG o WEBP válida." });
    }
    if (image.length > 11_500_000) return send(res, 413, { error: "La imagen es demasiado grande. Prueba con una foto más pequeña." });

    const prompt = `Analiza visualmente este alimento para una aplicación educativa en español.
Responde ÚNICAMENTE con JSON válido, sin Markdown, con esta estructura:
{
 "food":"nombre del alimento",
 "condition":"Bueno, maduro, demasiado maduro, deteriorado o no determinable",
 "moldDetected":false,
 "summary":"explicación breve y prudente",
 "recipes":[
   {"name":"nombre","description":"descripción breve","ingredients":["ingrediente"],"steps":["paso"],"calories":250}
 ]
}
Reglas:
- Detecta solo lo que sea visible. No inventes el alimento si no se distingue; usa "No identificado".
- moldDetected debe ser true si se aprecia moho visible o hay indicios visuales claros de moho. Si no se puede determinar, explica esa limitación en summary y no afirmes que es seguro.
- No confundas manchas naturales, semillas o marcas de la piel con moho sin indicios suficientes.
- Si moldDetected es true, recipes debe ser [].
- Si no se detecta moho y el alimento se identifica, crea 2 o 3 recetas sencillas adecuadas al alimento. Si el estado parece deteriorado o no determinable, recipes debe ser [].
- No asegures que un alimento es seguro para comer basándote únicamente en una foto. No recomiendes probarlo para comprobarlo.
- Las calorías son aproximadas por ración.`;

    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        max_tokens: 1200,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: image } }
          ]
        }]
      })
    });
    const raw = await response.text();
    let result;
    try { result = JSON.parse(raw); } catch { throw new Error("Respuesta no válida del proveedor de IA."); }
    if (!response.ok) {
      const detail = result.error?.message || `Error del proveedor (HTTP ${response.status}).`;
      return send(res, response.status, { error: detail });
    }
    const content = result.choices?.[0]?.message?.content;
    if (!content) throw new Error("La IA no devolvió contenido.");
    const analysis = extractJSON(content);

    analysis.food = String(analysis.food || "No identificado");
    analysis.condition = String(analysis.condition || "No determinable");
    analysis.moldDetected = analysis.moldDetected === true;
    analysis.summary = String(analysis.summary || "No se pudo determinar el estado con certeza.");
    if (analysis.moldDetected || !analysis.food || analysis.food === "No identificado" ||
        /deteriorado|podrido|no determinable|no determinado/i.test(analysis.condition)) {
      analysis.recipes = [];
    } else if (!Array.isArray(analysis.recipes)) {
      analysis.recipes = [];
    }
    return send(res, 200, { analysis });
  } catch (error) {
    return send(res, 500, { error: error.message || "Error interno al analizar la imagen." });
  }
}
