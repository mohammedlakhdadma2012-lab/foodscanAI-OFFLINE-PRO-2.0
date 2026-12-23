const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const photo = document.getElementById("photo");

const startCamera = document.getElementById("startCamera");
const captureButton = document.getElementById("captureButton");
const stopCamera = document.getElementById("stopCamera");

const statusText = document.getElementById("status");
const foodName = document.getElementById("foodName");
const ripeness = document.getElementById("ripeness");
const mold = document.getElementById("mold");

const themeButton = document.getElementById("themeButton");
const ingredientInput = document.getElementById("ingredientInput");
const addIngredient = document.getElementById("addIngredient");
const shoppingList = document.getElementById("shoppingList");

let cameraStream = null;
let capturedPhoto = null;
let categories = [];

// Cargar categorías
async function loadCategories() {
  try {
    const response = await fetch("./modelo/alimentos/labels.json");
    if (!response.ok) throw new Error("No se encontró labels.json");

    const data = await response.json();
    categories = data.categorias || [];

    statusText.textContent =
      `Categorías cargadas: ${categories.length}. Modelo de IA pendiente.`;
  } catch (error) {
    statusText.textContent =
      "No se pudieron cargar las categorías. Comprueba labels.json.";
    console.error(error);
  }
}

// Activar cámara trasera
startCamera.addEventListener("click", async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    });

    video.srcObject = cameraStream;
    video.hidden = false;
    photo.hidden = true;

    await video.play();

    startCamera.disabled = true;
    captureButton.disabled = false;
    stopCamera.disabled = false;

    statusText.textContent = "Cámara activada. Enfoca un alimento.";
  } catch (error) {
    statusText.textContent =
      "No se pudo activar la cámara. Comprueba los permisos.";
    console.error(error);
  }
});

// Tomar fotografía
captureButton.addEventListener("click", () => {
  if (!cameraStream || !video.videoWidth) {
    statusText.textContent = "Primero activa la cámara.";
    return;
  }

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  capturedPhoto = canvas.toDataURL("image/jpeg", 0.9);
  photo.src = capturedPhoto;
  photo.hidden = false;

  statusText.textContent =
    "Fotografía capturada. Falta conectar el modelo de reconocimiento.";

  foodName.textContent = "Alimento: pendiente de analizar";
  ripeness.textContent = "Maduración: sin analizar";
  mold.textContent = "Moho: sin analizar";
});

// Detener cámara
stopCamera.addEventListener("click", () => {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  video.srcObject = null;
  video.hidden = true;

  startCamera.disabled = false;
  captureButton.disabled = true;
  stopCamera.disabled = true;

  statusText.textContent = "Cámara detenida.";
});

// Modo oscuro
function applyTheme() {
  const dark = localStorage.getItem("foodscan-theme") === "dark";
  document.body.classList.toggle("dark", dark);
  themeButton.textContent = dark
    ? "☀️ Modo claro"
    : "🌙 Modo oscuro";
}

themeButton.addEventListener("click", () => {
  const dark = document.body.classList.contains("dark");
  localStorage.setItem("foodscan-theme", dark ? "light" : "dark");
  applyTheme();
});

// Lista de la compra
let shoppingItems = [];

function saveShopping() {
  localStorage.setItem(
    "foodscan-shopping",
    JSON.stringify(shoppingItems)
  );
}

function renderShopping() {
  shoppingList.innerHTML = "";

  shoppingItems.forEach((item, index) => {
    const li = document.createElement("li");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = item.done;

    checkbox.addEventListener("change", () => {
      shoppingItems[index].done = checkbox.checked;
      saveShopping();
      renderShopping();
    });

    const label = document.createElement("span");
    label.textContent = " " + item.name + " ";

    if (item.done) {
      label.style.textDecoration = "line-through";
    }

    const remove = document.createElement("button");
    remove.textContent = "Eliminar";

    remove.addEventListener("click", () => {
      shoppingItems.splice(index, 1);
      saveShopping();
      renderShopping();
    });

    li.append(checkbox, label, remove);
    shoppingList.appendChild(li);
  });
}

addIngredient.addEventListener("click", () => {
  const name = ingredientInput.value.trim();
  if (!name) return;

  shoppingItems.push({ name, done: false });
  ingredientInput.value = "";

  saveShopping();
  renderShopping();
});

function loadShopping() {
  try {
    shoppingItems = JSON.parse(
      localStorage.getItem("foodscan-shopping") || "[]"
    );

    if (!Array.isArray(shoppingItems)) shoppingItems = [];
  } catch {
    shoppingItems = [];
  }

  renderShopping();
}

// Inicio
applyTheme();
loadShopping();
loadCategories();

