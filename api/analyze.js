
export default async function handler(req, res) {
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

    const { image } = req.body || {};

    if (!image || typeof image !== "string") {
      return res.status(400).json({
        error: "No se ha recibido ninguna imagen"
      });
    }

    const match = image.match(
      /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "Formato de imagen no válido"
      });
    }

    const mimeType = match[1];
    const base64Image = match[2];

    if (base64Image.length > 10_000_000) {
      return res.status(413).json({
        error: "La imagen es demasiado grande"
      });
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "meta-llama/llama-4-scout-17b-16e-instruct",
          temperature: 0.2,
          max_tokens: 700,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Analiza este alimento en español. Identifica el alimento si puedes y describe únicamente lo que se aprecia en la imagen: aspecto, maduración y posibles señales visibles de moho o deterioro. Separa observaciones de suposiciones. No asegures que sea seguro para comer. Si no puedes identificarlo, dilo."
                },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:${mimeType};base64,${base64Image}`
                  }
                }
              ]
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq error:", data);

      return res.status(502).json({
        error: data.error?.message || "Error al analizar la imagen"
      });
    }

    const analysis =
      data.choices?.[0]?.message?.content;

    if (!analysis) {
      return res.status(502).json({
        error: "La IA no ha devuelto ningún análisis"
      });
    }

    return res.status(200).json({
      success: true,
      analysis
    });

  } catch (error) {
    console.error("Analysis error:", error);

    return res.status(500).json({
      error: "Error interno al analizar el alimento"
    });
  }
}

