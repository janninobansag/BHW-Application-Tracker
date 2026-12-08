"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, ContactRound, LayoutDashboard, MessageSquareText, Scale, UsersRound } from "lucide-react";

export function SidebarNavigation({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return <nav aria-label="Main navigation" className="side-nav">
    <span className="side-nav-label">Workspace</span>
    <Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}><LayoutDashboard aria-hidden="true" /><span>Dashboard</span></Link>
    <Link href="/" aria-current={pathname === "/" || pathname.startsWith("/records/") ? "page" : undefined}><ClipboardList aria-hidden="true" /><span>Vitamin A & Deworming</span></Link>
    <Link href="/worker-portfolio" aria-current={pathname === "/worker-portfolio" ? "page" : undefined}><ContactRound aria-hidden="true" /><span>Household Profiling</span></Link>
    <Link href="/operation-timbang" aria-current={pathname === "/operation-timbang" ? "page" : undefined}><Scale aria-hidden="true" /><span>Operation Timbang</span></Link>
    {isAdmin && <Link href="/admin" aria-current={pathname === "/admin" ? "page" : undefined}><UsersRound aria-hidden="true" /><span>Administration</span></Link>}
    {isAdmin && <Link href="/admin/feedback" aria-current={pathname === "/admin/feedback" ? "page" : undefined}><MessageSquareText aria-hidden="true" /><span>Feedback</span></Link>}
  </nav>;
}
