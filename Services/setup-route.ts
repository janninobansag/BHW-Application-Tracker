export type SetupStatus = "complete" | "incomplete" | "unavailable";

export function setupRedirect(status: SetupStatus, page: "login" | "setup"): string | null {
  if (status === "unavailable") return null;
  if (page === "login") return status === "incomplete" ? "/setup" : null;
  return status === "complete" ? "/login" : null;
}
