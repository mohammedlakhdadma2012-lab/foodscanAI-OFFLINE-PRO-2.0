const fileInput = document.getElementById("fileInput");
const cameraInput = document.getElementById("cameraInput");
const analyzeButton = document.getElementById("analyzeButton");
const preview = document.getElementById("preview");
const result = document.getElementById("result");
const status = document.getElementById("status");

let selectedImage = null;

function showStatus(message) {
  if (status) status.textContent = message;
}

function showResult(message) {
  if (result) {
    result.textContent = message;
    result.style.whiteSpace = "pre-wrap";
  }
}

function loadImage(file) {
  if (!file || !file.type.startsWith("image/")) {
    showStatus("Selecciona una imagen válida.");
    return;
  }

  selectedImage = file;

  if (preview) {
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
  }

  analyzeButton.disabled = false;
  showResult("");
  showStatus("Imagen preparada.");
}

if (fileInput) {
  fileInput.addEventListener("change", event => {
    loadImage(event.target.files[0]);
  });
}

if (cameraInput) {
  cameraInput.addEventListener("change", event => {
    loadImage(event.target.files[0]);
  });
}

if (analyzeButton) {
  analyzeButton.addEventListener("click", async () => {
    if (!selectedImage) {
      showStatus("Primero selecciona una foto.");
      return;
    }

    analyzeButton.disabled = true;
    showStatus("Analizando alimento...");
    showResult("");

    try {
      const image = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(
          new Error("No se pudo leer la imagen.")
        );

        reader.readAsDataURL(selectedImage);
      });

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ image })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "No se pudo analizar la imagen."
        );
      }

      const analysis = data.analysis;

      if (!analysis || typeof analysis !== "string") {
        throw new Error(
          "La respuesta no contiene el texto del análisis."
        );
      }

      showResult(analysis);
      showStatus("Análisis terminado.");

    } catch (error) {
      showStatus("Error en el análisis.");
      showResult(error.message);
      console.error(error);

    } finally {
      analyzeButton.disabled = false;
    }
  });
}

