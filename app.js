const $ = (id) => document.getElementById(id);

const photo = $("photo");
const preview = $("preview");
const camera = $("camera");
const placeholder = $("placeholder");

const choosePhoto = $("choosePhoto");
const startCamera = $("startCamera");
const takePhoto = $("takePhoto");
const stopCamera = $("stopCamera");
const analyze = $("analyze");

const analysisStatus = $("analysisStatus");
const analysisResult = $("analysisResult");

const chatForm = $("chatForm");
const chatInput = $("chatInput");
const chatMessages = $("chatMessages");
const chatStatus = $("chatStatus");

let selectedImage = null;
let cameraStream = null;

function setStatus(message) {
  analysisStatus.textContent = message;
}

function showPreview(blob) {
  selectedImage = blob;

  preview.src = URL.createObjectURL(blob);
  preview.hidden = false;
  placeholder.hidden = true;

  analyze.disabled = false;
  analysisResult.hidden = true;
  setStatus("Foto preparada.");
}

choosePhoto.addEventListener("click", () => {
  photo.click();
});

photo.addEventListener("change", () => {
  const file = photo.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    setStatus("Selecciona una imagen válida.");
    return;
  }

  showPreview(file);
});

startCamera.addEventListener("click", async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false
    });

    camera.srcObject = cameraStream;
    camera.hidden = false;
    preview.hidden = true;
    placeholder.hidden = true;

    await camera.play();

    startCamera.hidden = true;
    takePhoto.hidden = false;
    stopCamera.hidden = false;

    setStatus("Cámara preparada.");
  } catch (error) {
    setStatus("No se pudo abrir la cámara. Comprueba los permisos.");
  }
});

takePhoto.addEventListener("click", () => {
  if (!camera.videoWidth) {
    setStatus("Espera a que se active la cámara.");
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = camera.videoWidth;
  canvas.height = camera.videoHeight;

  const context = canvas.getContext("2d");
  context.drawImage(camera, 0, 0);

  canvas.toBlob((blob) => {
    if (blob) showPreview(blob);
  }, "image/jpeg", 0.85);

  stopCameraStream();
});

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  camera.srcObject = null;
  camera.hidden = true;

  startCamera.hidden = false;
  takePhoto.hidden = true;
  stopCamera.hidden = true;
}

stopCamera.addEventListener("click", stopCameraStream);

analyze.addEventListener("click", async () => {
  if (!selectedImage) {
    setStatus("Primero selecciona una foto.");
    return;
  }

  analyze.disabled = true;
  setStatus("Analizando alimento...");
  analysisResult.hidden = true;

  try {
    const image = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));

      reader.readAsDataURL(selectedImage);
    });

    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error al analizar.");
    }

    if (!data.analysis) {
      throw new Error("La IA no ha devuelto ningún análisis.");
    }

    analysisResult.textContent = data.analysis;
    analysisResult.style.whiteSpace = "pre-wrap";
    analysisResult.hidden = false;

    setStatus("Análisis terminado.");

  } catch (error) {
    setStatus("Error en el análisis.");
    analysisResult.textContent = error.message;
    analysisResult.hidden = false;
  } finally {
    analyze.disabled = false;
  }
});

// CHAT

function addMessage(message, type) {
  const bubble = document.createElement("div");
  bubble.className = "bubble " + type;
  bubble.textContent = message;

  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = chatInput.value.trim();
  if (!message) return;

  addMessage(message, "user");
  chatInput.value = "";
  chatStatus.textContent = "FoodScanAI está respondiendo...";

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error en el chat.");
    }

    const answer =
      data.reply || data.response || data.message;

    if (!answer) {
      throw new Error("La respuesta del chat está vacía.");
    }

    addMessage(answer, "assistant");
    chatStatus.textContent = "";

  } catch (error) {
    chatStatus.textContent = error.message;
  }
});

