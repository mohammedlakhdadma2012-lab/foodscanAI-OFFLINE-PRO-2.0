
import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json({ limit: "12mb" }));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";

// Comprobar configuración
app.get("/api/status", (req, res) => {
  res.json({
    online: true,
    aiConfigured: Boolean(process.env.OPENAI_API_KEY),
    app: "FoodScanAI PRO 2.0"
  });
});

// ANALIZAR FOTOGRAFÍAS
app.post("/api/analyze", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        error: "Falta configurar OPENAI_API_KEY en el servidor."
      });
    }

    const { image } = req.body;

    if (
      typeof image !== "string" ||
      !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image)
    ) {
      return res.status(400).json({
        error: "La fotografía no es válida."
      });
    }

    if (image.length > 11_000_000) {
      return res.status(413).json({
        error: "La fotografía es demasiado grande."
      });
    }

    const response = await openai.responses.create({
      model: MODEL,
      instructions: `
Eres FoodScanAI, un asistente especializado en alimentos.

Analiza fotografías de frutas y verduras.

Responde en español y de forma clara.

Incluye:
1. Alimento identificado.
2. Estado visual: fresco, maduro o posiblemente deteriorado.
3. Señales visibles de moho, si existen.
4. Observaciones sobre su aspecto.
5. Recomendación general.

No inventes información que no puedas observar.
Si no identificas el alimento, dilo.
No asegures que un alimento es seguro para comer
solo por su apariencia.
      `,
      input: [{
        role: "user",
        content: [
          {
            type: "input_text",
            text: "Analiza este alimento."
          },
          {
            type: "input_image",
            image_url: image,
            detail: "high"
          }
        ]
      }]
    });

    res.json({
      analysis: response.output_text
    });

  } catch (error) {
    console.error("Error de análisis:", error.message);

    res.status(500).json({
      error: "No se pudo analizar la fotografía. Comprueba el servidor y la API."
    });
  }
});

// CHAT FOODSCANAI
app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        error: "Falta configurar OPENAI_API_KEY en el servidor."
      });
    }

    const { message, context, history } = req.body;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 4000
    ) {
      return res.status(400).json({
        error: "El mensaje no es válido."
      });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-20).filter(item =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
        ).map(item => ({
          role: item.role,
          content: item.content.slice(0, 4000)
        }))
      : [];

    const response = await openai.responses.create({
      model: MODEL,
      instructions: `
Eres FoodScanAI PRO 2.0.

Tu función es ayudar con:
- Frutas y verduras.
- Identificación de alimentos.
- Maduración y deterioro visual.
- Moho visible.
- Recetas.
- Información nutricional aproximada.

Responde siempre en español.
Sé claro y breve.
Utiliza el análisis de la fotografía como contexto
cuando esté disponible.
No inventes resultados ni afirmes que puedes ver
una fotografía si no se ha enviado.
`,
      input: [
        {
          role: "developer",
          content: "Análisis del alimento:\n" +
            (typeof context === "string"
              ? context.slice(0, 6000)
              : "Todavía no hay análisis.")
        },
        ...safeHistory,
        {
          role: "user",
          content: message.trim()
        }
      ]
    });

    res.json({
      reply: response.output_text
    });

  } catch (error) {
    console.error("Error del chat:", error.message);

    res.status(500).json({
      error: "No se pudo responder. Comprueba la conexión con OpenAI."
    });
  }
});

// SERVIR LA WEB
app.use(express.static(__dirname));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`FoodScanAI PRO 2.0 activo en el puerto ${PORT}`);
});

