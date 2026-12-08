import { queueWorkerFeedback, syncWorkerFeedback } from "/worker-offline-store.js";

export function setupOfflineFeedback() {
  const button = document.getElementById("send-feedback-button");
  const dialog = document.getElementById("user-feedback-dialog");
  const form = document.getElementById("user-feedback-form");
  const notice = document.getElementById("user-feedback-notice");
  const error = document.getElementById("user-feedback-error");
  if (!button || !dialog || !form) return;
  let draftId = "";
  button.addEventListener("click", () => { notice.textContent = ""; error.textContent = ""; dialog.showModal(); });
  document.getElementById("user-feedback-cancel").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const category = String(data.get("category") || "");
    const message = String(data.get("message") || "").trim();
    if (!["bug", "suggestion", "other"].includes(category) || message.length < 10 || message.length > 2000) { error.textContent = "Choose a category and enter 10–2,000 characters."; return; }
    draftId ||= crypto.randomUUID();
    const save = document.getElementById("user-feedback-save");
    save.disabled = true;
    error.textContent = "";
    try {
      await queueWorkerFeedback({ id: draftId, category, message });
      let sent = false;
      if (navigator.onLine) {
        try { await syncWorkerFeedback(); sent = true; } catch { /* The queued copy will retry. */ }
      }
      notice.textContent = sent ? "Feedback sent to the administrator." : "Feedback saved on this device. It will send when you reconnect.";
      form.reset();
      draftId = "";
      dialog.close();
    } catch (cause) { error.textContent = cause instanceof Error ? cause.message : "Could not save feedback. Your message is still in the form."; }
    finally { save.disabled = false; }
  });
}
