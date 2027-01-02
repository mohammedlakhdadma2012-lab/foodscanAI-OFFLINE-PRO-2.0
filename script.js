// En Vercel, la web y la API usan el mismo dominio.
// Si publicas el frontend en GitHub Pages, cambia API_BASE por tu dominio estable de Vercel.
const API_BASE = location.hostname.endsWith("github.io")
  ? "https://foodscanai-offline-pro-20.vercel.app"
  : "";

const $ = (id) => document.getElementById(id);
const video = $("video"), preview = $("preview"), placeholder = $("placeholder");
let cameraStream = null;
let selectedImage = null;
let lastAnalysis = null;
let chatHistory = [];

function setStatus(message) { $("status").textContent = message; }

function addMessage(text, who) {
  const node = document.createElement("div");
  node.className = `bubble ${who}`;
  node.textContent = text;
  $("chatLog").appendChild(node);
  $("chatLog").scrollTop = $("chatLog").scrollHeight;
}

function stopCamera() {
  if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
  cameraStream = null;
  video.srcObject = null;
  video.style.display = "none";
  $("stopCamera").disabled = true;
  $("capture").disabled = true;
}

$("startCamera").addEventListener("click", async () => {
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("La cámara requiere HTTPS y un navegador compatible.");
    stopCamera();
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } }, audio: false
    });
    video.srcObject = cameraStream;
    video.style.display = "block";
    preview.style.display = "none";
    placeholder.style.display = "none";
    $("stopCamera").disabled = false;
    $("capture").disabled = false;
    setStatus("Cámara activada. Coloca el alimento en el encuadre y haz una foto.");
  } catch (error) {
    setStatus("No se pudo abrir la cámara: " + error.message);
  }
});

$("stopCamera").addEventListener("click", () => {
  stopCamera();
  if (!selectedImage) placeholder.style.display = "block";
  setStatus("Cámara apagada.");
});

function useImage(file) {
  if (!file || !file.type.startsWith("image/")) {
    setStatus("Selecciona un archivo de imagen válido.");
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    setStatus("La imagen supera 8 MB. Selecciona una foto más pequeña.");
    return;
  }
  selectedImage = file;
  const url = URL.createObjectURL(file);
  preview.src = url;
  preview.style.display = "block";
  video.style.display = "none";
  placeholder.style.display = "none";
  $("analyze").disabled = false;
  setStatus("Foto preparada. Pulsa «Analizar alimento».");
}

$("imageFile").addEventListener("change", (event) => useImage(event.target.files[0]));

$("capture").addEventListener("click", () => {
  if (!video.videoWidth) return setStatus("La cámara todavía no está lista.");
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(blob => {
    if (!blob) return setStatus("No se pudo capturar la foto.");
    useImage(new File([blob], "foodscan-photo.jpg", { type: "image/jpeg" }));
  }, "image/jpeg", 0.88);
});

async function postJSON(path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); }
  catch { throw new Error(`El servidor no devolvió JSON (HTTP ${response.status}). Comprueba la ruta ${path} y el despliegue de Vercel.`); }
  if (!response.ok) throw new Error(data.error || `Error HTTP ${response.status}`);
  return data;
}

function renderAnalysis(data) {
  lastAnalysis = data;
  chatHistory = [];
  $("resultPanel").style.display = "block";
  $("foodName").textContent = data.food || "No identificado";
  $("foodState").textContent = data.condition || "No determinado";
  $("moldState").textContent = data.moldDetected ? "Sí" : "No detectado";
  $("analysisSummary").textContent = data.summary || "";
  const hasMold = Boolean(data.moldDetected);
  $("moldWarning").hidden = !hasMold;
  $("recipeSection").hidden = hasMold;
  $("recipes").replaceChildren();

  if (!hasMold && Array.isArray(data.recipes)) {
    data.recipes.forEach(recipe => {
      const card = document.createElement("article");
      card.className = "recipe";
      const title = document.createElement("h3");
      title.textContent = recipe.name || "Receta";
      const description = document.createElement("p");
      description.textContent = recipe.description || "";
      const ingredients = document.createElement("p");
      ingredients.textContent = recipe.ingredients?.length ? "Ingredientes: " + recipe.ingredients.join(", ") : "";
      const steps = document.createElement("p");
      steps.textContent = recipe.steps?.length ? "Preparación: " + recipe.steps.join(" ") : "";
      const nutrition = document.createElement("p");
      nutrition.textContent = recipe.calories ? `Energía aproximada: ${recipe.calories} kcal por ración` : "";
      card.append(title, description, ingredients, steps, nutrition);
      $("recipes").appendChild(card);
    });
    if (!$("recipes").children.length) $("recipes").textContent = "No se han generado recetas para este alimento.";
  }

  addMessage(
    hasMold
      ? `He terminado el análisis: ${data.food || "alimento no identificado"}. Se ha detectado posible moho. No mostraré recetas ni recomendaré consumirlo.`
      : `He analizado ${data.food || "un alimento"}. Estado: ${data.condition || "no determinado"}. Ya puedes preguntarme sobre este resultado.`,
    "bot"
  );
}

$("analyze").addEventListener("click", async () => {
  if (!selectedImage) return;
  $("analyze").disabled = true;
  setStatus("Analizando la imagen con IA...");
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
      reader.readAsDataURL(selectedImage);
    });
    const data = await postJSON("/api/analyze", { image: dataUrl });
    const result = data.analysis || data.result || data;
    if (!result || typeof result !== "object") throw new Error("La respuesta de análisis no tiene el formato esperado.");
    renderAnalysis(result);
    setStatus("Análisis terminado.");
  } catch (error) {
    setStatus("Error de análisis: " + error.message);
  } finally {
    $("analyze").disabled = false;
  }
});

$("chatForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = $("chatInput").value.trim();
  if (!message) return;
  $("chatInput").value = "";
  addMessage(message, "user");
  $("sendChat").disabled = true;
  try {
    const data = await postJSON("/api/chat", {
      message,
      context: lastAnalysis,
      history: chatHistory.slice(-12)
    });
    const reply = data.reply || data.response || data.message;
    if (!reply) throw new Error("La IA no ha enviado una respuesta.");
    addMessage(reply, "bot");
    chatHistory.push({ role: "user", content: message }, { role: "assistant", content: reply });
    chatHistory = chatHistory.slice(-12);
  } catch (error) {
    addMessage("No he podido responder: " + error.message, "bot");
  } finally {
    $("sendChat").disabled = false;
    $("chatInput").focus();
  }
});
