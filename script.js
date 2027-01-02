(() => {
  "use strict";

  const API_BASE = ""; // En Vercel, usa la misma dirección de la web.
  const $ = (id) => document.getElementById(id);
  const camera = $("camera");
  const preview = $("preview");
  const imageInput = $("imageInput");
  let stream = null;
  let imageData = "";

  function setStatus(id, message) { $(id).textContent = message || ""; }
  function setResult(id, message) { $(id).textContent = message || ""; }

  $("themeButton").addEventListener("click", () => {
    const dark = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("foodscan-theme", dark ? "dark" : "light");
    $("themeButton").textContent = dark ? "☀️ Cambiar tema" : "🌙 Cambiar tema";
  });

  const savedTheme = localStorage.getItem("foodscan-theme");
  if (savedTheme === "dark") {
    document.documentElement.dataset.theme = "dark";
    $("themeButton").textContent = "☀️ Cambiar tema";
  }

  async function stopCamera() {
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    camera.srcObject = null;
    camera.style.display = "none";
    $("captureButton").disabled = true;
  }

  $("cameraButton").addEventListener("click", async () => {
    setStatus("cameraStatus", "Solicitando permiso para usar la cámara…");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("La cámara requiere HTTPS. Abre la web desde Vercel.");
      }
      await stopCamera();
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } }, audio: false
      });
      camera.srcObject = stream;
      camera.style.display = "block";
      preview.style.display = "none";
      await camera.play();
      $("captureButton").disabled = false;
      setStatus("cameraStatus", "Cámara activada.");
    } catch (error) {
      setStatus("cameraStatus", "No se pudo abrir la cámara: " + error.message);
    }
  });

  $("captureButton").addEventListener("click", async () => {
    if (!stream || !camera.videoWidth) {
      setStatus("cameraStatus", "Primero abre la cámara y espera a que aparezca la imagen.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = camera.videoWidth;
    canvas.height = camera.videoHeight;
    canvas.getContext("2d").drawImage(camera, 0, 0);
    imageData = canvas.toDataURL("image/jpeg", 0.88);
    preview.src = imageData;
    preview.style.display = "block";
    $("analyzeButton").disabled = false;
    setStatus("cameraStatus", "Foto preparada. Pulsa Analizar.");
    await stopCamera();
  });

  $("chooseButton").addEventListener("click", () => imageInput.click());
  imageInput.addEventListener("change", () => {
    const file = imageInput.files && imageInput.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("cameraStatus", "El archivo seleccionado no es una imagen.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      imageData = String(reader.result || "");
      preview.src = imageData;
      preview.style.display = "block";
      $("analyzeButton").disabled = false;
      setStatus("cameraStatus", "Imagen cargada. Pulsa Analizar.");
      stopCamera();
    };
    reader.onerror = () => setStatus("cameraStatus", "No se pudo leer la imagen.");
    reader.readAsDataURL(file);
  });

  async function postJSON(path, body) {
    const response = await fetch(API_BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); }
    catch (_) {
      throw new Error("El servidor no devolvió JSON. Comprueba que las rutas /api están desplegadas en Vercel.");
    }
    if (!response.ok) throw new Error(data.error || data.message || ("Error HTTP " + response.status));
    return data;
  }

  $("analyzeButton").addEventListener("click", async () => {
    if (!imageData) return;
    $("analyzeButton").disabled = true;
    setStatus("cameraStatus", "Analizando imagen…");
    setResult("analysisResult", "");
    try {
      const data = await postJSON("/api/analyze", { image: imageData });
      setResult("analysisResult", data.analysis || data.result || data.message || "No se recibió un análisis.");
      setStatus("cameraStatus", "Análisis terminado.");
    } catch (error) {
      setStatus("cameraStatus", "Error: " + error.message);
    } finally {
      $("analyzeButton").disabled = false;
    }
  });

  $("sendButton").addEventListener("click", async () => {
    const question = $("chatQuestion").value.trim();
    if (!question) {
      setStatus("chatStatus", "Escribe una pregunta antes de enviar.");
      return;
    }
    if (question.length > 2000) {
      setStatus("chatStatus", "La pregunta supera los 2000 caracteres.");
      return;
    }
    $("sendButton").disabled = true;
    setStatus("chatStatus", "La IA está preparando la respuesta…");
    setResult("chatResult", "");
    try {
      const data = await postJSON("/api/chat", { message: question });
      setResult("chatResult", data.reply || data.response || data.message || "No se recibió respuesta.");
      setStatus("chatStatus", "Respuesta recibida.");
    } catch (error) {
      setStatus("chatStatus", "Error: " + error.message);
    } finally {
      $("sendButton").disabled = false;
    }
  });

  $("clearChatButton").addEventListener("click", () => {
    $("chatQuestion").value = "";
    setResult("chatResult", "");
    setStatus("chatStatus", "");
  });

  window.addEventListener("pagehide", stopCamera);
})();
