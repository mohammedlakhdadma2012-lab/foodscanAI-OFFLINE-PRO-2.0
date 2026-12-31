(() => {
  const API_URL = "/api/chat";

  const input = document.querySelector("#chatInput");
  const button = document.querySelector("#sendChat");
  const chat = document.querySelector("#chatMessages");

  if (!input || !button || !chat) {
    console.error("No se encuentran los elementos del chat.");
    return;
  }

  async function enviar() {
    const message = input.value.trim();
    if (!message) return;

    chat.innerHTML += `<p><b>Tú:</b> ${message.replace(/</g, "&lt;")}</p>`;
    input.value = "";
    button.disabled = true;

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message })
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Error del servidor");

      chat.innerHTML += `<p><b>FoodScanAI:</b> ${data.reply || data.response}</p>`;
    } catch (error) {
      chat.innerHTML += `<p>Error: ${error.message}</p>`;
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener("click", enviar);
})();
