"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { UserFeedback } from "@/Data/entities";

const statusLabels = { new: "New", in_review: "In review", resolved: "Resolved" } as const;
const categoryLabels = { bug: "Bug", suggestion: "Suggestion", other: "Other" } as const;

function FeedbackItem({ item }: { item: UserFeedback }) {
  const router = useRouter();
  const [status, setStatus] = useState<UserFeedback["status"]>(item.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function changeStatus(next: UserFeedback["status"]) {
    if (next === status) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/backend/admin/feedback/${encodeURIComponent(item.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ status: next }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Could not update the status.");
      setStatus(result.feedback.status);
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update the status."); }
    finally { setBusy(false); }
  }
  const date = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(item.created_at));
  return <li className="admin-feedback-item"><article>
    <div className="admin-feedback-meta"><strong>{item.author_name}</strong><span><time dateTime={item.created_at}>{date}</time></span></div>
    <span className="admin-feedback-category">{categoryLabels[item.category]}</span>
    <p className="admin-feedback-message">{item.message}</p>
    <div className="admin-feedback-status"><label htmlFor={`feedback-status-${item.id}`}>Status</label><select id={`feedback-status-${item.id}`} value={status} disabled={busy} onChange={(event) => void changeStatus(event.target.value as UserFeedback["status"])}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>{busy && <span className="admin-feedback-status-note">Saving…</span>}</div>
    {error && <p className="app-feedback-error" role="alert">{error}</p>}
  </article></li>;
}

export function AdminFeedbackList({ feedback, total, page, pageSize, status }: { feedback: UserFeedback[]; total: number; page: number; pageSize: number; status: string }) {
  const router = useRouter();
  const link = (target: number) => `/admin/feedback?status=${encodeURIComponent(status)}&page=${target}`;
  return <section className="admin-feedback-panel" aria-labelledby="admin-feedback-heading">
    <div className="admin-feedback-head"><div><h2 id="admin-feedback-heading">User feedback</h2><p>Read suggestions and issues sent by your team.</p></div>
      <label className="admin-feedback-filter">Show <select value={status} onChange={(event) => router.push(`/admin/feedback?status=${encodeURIComponent(event.target.value)}&page=1`)}><option value="all">All statuses</option>{Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
    </div>
    {feedback.length ? <ul className="admin-feedback-list">{feedback.map((item) => <FeedbackItem key={item.id} item={item} />)}</ul> : <div className="admin-feedback-empty">No feedback in this view yet.</div>}
    {total > pageSize && <nav className="admin-feedback-pagination" aria-label="Feedback pages"><span>{total} submissions · Page {page} of {Math.ceil(total / pageSize)}</span><div>{page > 1 && <Link href={link(page - 1)}>Previous</Link>}{page * pageSize < total && <Link href={link(page + 1)}>Next</Link>}</div></nav>}
  </section>;
}
