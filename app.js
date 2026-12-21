
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const photo = document.getElementById("photo");

const startCamera = document.getElementById("startCamera");
const captureButton = document.getElementById("captureButton");
const stopCamera = document.getElementById("stopCamera");
const statusText = document.getElementById("status");

let cameraStream = null;

// Ocultar elementos al iniciar
video.style.display = "none";
photo.hidden = true;

// ACTIVAR CÁMARA
startCamera.addEventListener("click", async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    video.srcObject = cameraStream;
    video.style.display = "block";
    photo.hidden = true;

    await video.play();

    startCamera.disabled = true;
    captureButton.disabled = false;
    stopCamera.disabled = false;

    statusText.textContent = "Cámara activada. Coloca el alimento delante.";
  } catch (error) {
    statusText.textContent =
      "No se pudo activar la cámara. Comprueba los permisos.";
  }
});

// TOMAR FOTO
captureButton.addEventListener("click", () => {
  if (!cameraStream) return;

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  photo.src = canvas.toDataURL("image/jpeg", 0.9);
  photo.hidden = false;

  statusText.textContent =
    "Foto tomada. Todavía falta conectar el modelo de inteligencia artificial.";
});

// DETENER CÁMARA
stopCamera.addEventListener("click", () => {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  video.srcObject = null;
  video.style.display = "none";

  startCamera.disabled = false;
  captureButton.disabled = true;
  stopCamera.disabled = true;

  statusText.textContent = "Cámara detenida.";
});

// MODO OSCURO
const themeButton = document.getElementById("themeButton");

themeButton.addEventListener("click", () => {
  document.body.classList.toggle("dark");

  const darkMode = document.body.classList.contains("dark");

  themeButton.textContent = darkMode
    ? "☀️ Modo claro"
    : "🌙 Modo oscuro";

  localStorage.setItem("foodscan-theme", darkMode ? "dark" : "light");
});

if (localStorage.getItem("foodscan-theme") === "dark") {
  document.body.classList.add("dark");
  themeButton.textContent = "☀️ Modo claro";
}

// LISTA DE LA COMPRA
const ingredientInput = document.getElementById("ingredientInput");
const addIngredient = document.getElementById("addIngredient");
const shoppingList = document.getElementById("shoppingList");

let ingredients = JSON.parse(
  localStorage.getItem("foodscan-shopping") || "[]"
);

function renderShoppingList() {
  shoppingList.innerHTML = "";

  ingredients.forEach((ingredient, index) => {
    const li = document.createElement("li");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = ingredient.done;

    checkbox.addEventListener("change", () => {
      ingredients[index].done = checkbox.checked;
      saveShoppingList();
    });

    const span = document.createElement("span");
    span.textContent = " " + ingredient.name;
    if (ingredient.done) {
      span.style.textDecoration = "line-through";
    }

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Eliminar";

    deleteButton.addEventListener("click", () => {
      ingredients.splice(index, 1);
      saveShoppingList();
    });

    li.append(checkbox, span, deleteButton);
    shoppingList.appendChild(li);
  });
}

function saveShoppingList() {
  localStorage.setItem("foodscan-shopping", JSON.stringify(ingredients));
  renderShoppingList();
}

addIngredient.addEventListener("click", () => {
  const name = ingredientInput.value.trim();

  if (!name) return;

  ingredients.push({ name, done: false });
  ingredientInput.value = "";
  saveShoppingList();
});

renderShoppingList();

// REGISTRAR SERVICE WORKER
if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("./sw.js");
      console.log("FoodScanAI: modo offline preparado.");
    } catch (error) {
      console.error("Error al registrar el modo offline:", error);
    }
  });
}


