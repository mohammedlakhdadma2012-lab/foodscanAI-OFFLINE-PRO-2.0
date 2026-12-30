# FoodScanAI PRO 2.0

Aplicación web en español para analizar imágenes de alimentos y conversar sobre recetas mediante una API de IA.

## Funciones
- Seleccionar una foto o hacerla con la cámara trasera.
- Analizar visualmente frutas y verduras.
- Describir señales visibles de maduración o posible deterioro.
- Proponer una receta.
- Chat de preguntas y respuestas sobre alimentos.

## Tecnología
- Frontend: HTML, CSS y JavaScript.
- Backend: funciones serverless de Vercel.
- IA: modelo multimodal `qwen/qwen3.8-27b` servido por Groq.

## Configuración en Vercel
1. Importa este repositorio en Vercel.
2. En la configuración del proyecto, abre Variables de entorno.
3. Crea una variable de tipo secreto llamada `GROQ_API_KEY`.
4. Introduce el valor de la clave de API proporcionada por Groq. No la escribas en archivos públicos ni en el código del navegador.
5. Guarda y vuelve a desplegar el proyecto.

La cuenta del proveedor, la clave y cualquier configuración de facturación deben ser gestionadas por una persona adulta. Comprueba las condiciones y límites vigentes del plan antes de usarlo.

## Importante
El análisis de una fotografía es orientativo. La IA puede confundir manchas, sombras o suciedad con señales de deterioro y no puede certificar la seguridad alimentaria. No consumas un alimento dudoso basándote solo en la respuesta de la aplicación.
