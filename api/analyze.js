const MODEL = "qwen/qwen3.8-27b";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido." });
  }
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Falta configurar GROQ_API_KEY en las variables de entorno de Vercel." });
  }

  const image = req.body?.image;
  if (typeof image !== "string" ||
      !/^data:image\/(jpeg|png|webp);base64,/.test(image) ||
      image.length > 11_000_000) {
    return res.status(400).json({ error: "La imagen no es válida o supera el tamaño permitido. Usa JPG, PNG o WEBP de menos de 8 MB." });
  }

  const prompt = `Eres FoodScanAI, un asistente en español especializado en frutas, verduras y recetas.
Analiza únicamente lo que se pueda observar en la fotografía. Responde con estas secciones:
1. Alimento que parece ser (indica si no estás seguro).
2. Estado visible: aspecto fresco, maduro o posiblemente pasado; explica qué señales visuales observas.
3. Posibles señales de moho o deterioro: describe solo señales visibles y aclara si la imagen no permite confirmarlo.
4. Una receta sencilla que use ese alimento.
5. Una recomendación prudente.
No afirmes que un alimento es seguro para comer basándote en una foto. No confundas manchas naturales, sombras o suciedad con moho confirmado. Si hay indicios de moho, recomienda no consumirlo y pedir ayuda a una persona adulta. No inventes detalles que no se vean.`;

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: image } }
          ]
        }],
        temperature: 0.3,
        max_completion_tokens: 900
      })
    });

    const data = await response.json();
    if (!response.ok) {
      const message = data.error?.message || "El servicio de IA no pudo procesar la imagen.";
      return res.status(response.status >= 400 && response.status < 600 ? response.status : 502)
        .json({ error: message });
    }

    const result = data.choices?.[0]?.message?.content?.trim();
    if (!result) return res.status(502).json({ error: "La IA no devolvió un análisis." });
    return res.status(200).json({ result });
  } catch (error) {
    return res.status(500).json({ error: "Error de conexión con el servicio de IA." });
  }
}
