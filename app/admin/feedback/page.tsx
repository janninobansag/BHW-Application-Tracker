import { requireAdmin } from "@/Services/auth";
import { backendJson } from "@/Data/api-client";
import type { UserFeedback } from "@/Data/entities";
import { AppShell } from "@/Client/views/components/shell";
import { AdminFeedbackList } from "@/Client/views/components/admin-feedback-list";

export const dynamic = "force-dynamic";
export const metadata = { title: "Feedback | BHW Records" };

export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const status = ["new", "in_review", "resolved"].includes(params.status ?? "") ? params.status! : "all";
  const requestedPage = Number(params.page ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 100000 ? requestedPage : 1;
  const data = await backendJson<{ feedback: UserFeedback[]; total: number; page: number; pageSize: number }>(`/admin/feedback?status=${status}&page=${page}`);
  return <AppShell user={admin} title="Feedback" eyebrow=""><AdminFeedbackList {...data} status={status} /></AppShell>;
}
