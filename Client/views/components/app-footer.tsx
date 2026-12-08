"use client";

import { useRef, useState, type FormEvent } from "react";
import { MessageSquareText } from "lucide-react";
import type { AppUser } from "@/Data/entities";
import { queueWorkerFeedback, syncWorkerFeedback } from "@/public/worker-offline-store.js";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Client/shared/components/ui/dialog";

export function AppFooter({ user }: { user: AppUser }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const draftId = useRef("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const category = String(data.get("category") ?? "");
    const message = String(data.get("message") ?? "").trim();
    if (!["bug", "suggestion", "other"].includes(category) || message.length < 10 || message.length > 2000) {
      setError("Choose a category and enter 10–2,000 characters.");
      return;
    }
    draftId.current ||= crypto.randomUUID();
    const payload = { id: draftId.current, category: category as "bug" | "suggestion" | "other", message };
    setBusy(true);
    setError("");
    try {
      let outcome = "Feedback sent to the administrator.";
      if (user.role === "bhw") {
        try {
          await queueWorkerFeedback(payload);
          outcome = "Feedback saved on this device. It will send when you reconnect.";
          if (navigator.onLine) {
            try { await syncWorkerFeedback(); outcome = "Feedback sent to the administrator."; }
            catch { /* The encrypted queue will retry on reconnect. */ }
          }
        } catch (storageError) {
          if (!navigator.onLine) throw storageError;
          const response = await fetch("/api/backend/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), credentials: "same-origin" });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.message || "Could not send feedback. Please try again.");
        }
      } else {
        const response = await fetch("/api/backend/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), credentials: "same-origin" });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.message || "Could not send feedback. Please try again.");
      }
      formRef.current?.reset();
      draftId.current = "";
      setNotice(outcome);
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save feedback. Your message is still in the form.");
    } finally { setBusy(false); }
  }

  return <footer className="app-footer">
    <div className="app-footer-inner"><div className="app-footer-identity"><strong>BHW Records</strong><span>Minglanilla, Cebu</span></div>
      <div className="app-footer-actions">{notice && <span role="status" className="app-footer-notice">{notice}</span>}<button type="button" className="app-footer-feedback" onClick={() => { setNotice(""); setError(""); setOpen(true); }}><MessageSquareText aria-hidden="true" />Send feedback</button></div>
    </div>
    <Dialog open={open} onOpenChange={(next) => { if (!busy) setOpen(next); }}><DialogContent className="app-feedback-dialog"><DialogHeader><DialogTitle>Send feedback</DialogTitle><DialogDescription>Tell the administrator what could be improved. Please leave out patient details.</DialogDescription></DialogHeader>
      <form ref={formRef} onSubmit={submit} className="app-feedback-form">
        <label htmlFor="feedback-category">Category</label><select id="feedback-category" name="category" required defaultValue=""><option value="" disabled>Choose a category</option><option value="bug">Bug</option><option value="suggestion">Suggestion</option><option value="other">Other</option></select>
        <label htmlFor="feedback-message">Message</label><textarea id="feedback-message" name="message" rows={5} minLength={10} maxLength={2000} required placeholder="What happened, or what would help?" />
        <p className="app-feedback-hint">10–2,000 characters. Your name is included with your feedback.</p>
        {error && <p className="app-feedback-error" role="alert">{error}</p>}
        <DialogFooter><button type="button" className="secondary-button" onClick={() => setOpen(false)} disabled={busy}>Cancel</button><button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Send feedback"}</button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </footer>;
}
