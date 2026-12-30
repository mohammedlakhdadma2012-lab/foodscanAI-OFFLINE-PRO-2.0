
import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();

const PORT = process.env.PORT || 3000;
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// CONFIGURACIÓN
app.use(express.json({ limit: "12mb" }));
app.use(express.static(__dirname));

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// COMPROBAR SERVIDOR
app.get("/api/status", (req, res) => {
  res.json({
    app: "FoodScanAI PRO 2.0",
    online: true,
    aiConfigured: Boolean(openai)
  });
});

// FUNCIÓN PARA COMPROBAR IA
function checkAI(res) {
  if (!openai) {
    res.status(503).json({
      error: "Falta configurar OPENAI_API_KEY en el servidor."
    });
    return false;
  }
  return true;
}

// ANALIZAR FOTOGRAFÍA
app.post("/api/analyze", async (req, res) => {
  try {
    if (!checkAI(res)) return;

    const { image } = req.body;

    if (
      typeof image !== "string" ||
      !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image)
    ) {
      return res.status(400).json({
        error: "Fotografía no válida."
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
Eres FoodScanAI PRO 2.0, especialista en análisis visual
de frutas y verduras.

Responde en español.

Analiza:
1. Identificación del alimento.
2. Estado visual.
3. Maduración.
4. Posibles señales de moho.
5. Observaciones.
6. Recomendaciones generales.

Distingue entre lo que se observa y lo que no se puede confirmar.
No asegures que un alimento es seguro para consumir
basándote solamente en una fotografía.
Si hay dudas sobre su identificación, indícalo.
      `,
      input: [{
        role: "user",
        content: [
          {
            type: "input_text",
            text: "Analiza esta fotografía del alimento."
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
      analysis: response.output_text || "No se obtuvo ningún resultado."
    });

  } catch (error) {
    console.error("ERROR ANALIZANDO:", error.message);

    res.status(500).json({
      error: "Error al analizar la fotografía. Inténtalo de nuevo."
    });
  }
});

// CHAT CONECTADO AL ANÁLISIS
app.post("/api/chat", async (req, res) => {
  try {
    if (!checkAI(res)) return;

    const { message, context, history } = req.body;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 4000
    ) {
      return res.status(400).json({
        error: "Mensaje vacío o demasiado largo."
      });
    }

    const safeContext =
      typeof context === "string"
        ? context.slice(0, 6000)
        : "Todavía no hay análisis.";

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
Eres el asistente de FoodScanAI PRO 2.0.

Ayudas con:
- Frutas y verduras.
- Identificación de alimentos.
- Maduración.
- Moho visible.
- Conservación.
- Recetas.
- Nutrición aproximada.

Responde en español, de forma clara y útil.

Usa el análisis de la fotografía como contexto.
No inventes observaciones ni afirmes haber visto
una imagen si no se ha enviado.
`,
      input: [
        {
          role: "developer",
          content: "CONTEXTO DEL ANÁLISIS:\n" + safeContext
        },
        ...safeHistory,
        {
          role: "user",
          content: message.trim()
        }
      ]
    });

    res.json({
      reply: response.output_text || "No se recibió una respuesta."
    });

  } catch (error) {
    console.error("ERROR CHAT:", error.message);

    res.status(500).json({
      error: "Error en el chat. Comprueba la conexión con OpenAI."
    });
  }
});

// RUTAS NO ENCONTRADAS
app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({
      error: "Ruta API no encontrada."
    });
  }

  res.sendFile(path.join(__dirname, "index.html"));
});

// INICIAR SERVIDOR
app.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("🥗 FoodScanAI PRO 2.0");
  console.log("Servidor iniciado en puerto:", PORT);
  console.log("IA configurada:", Boolean(openai));
  console.log("--------------------------------");
});

