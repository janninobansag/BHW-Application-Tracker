import Link from "next/link";
import { ArrowRight, ClipboardList, Scale } from "lucide-react";
import type { Barangay, Child, ManagedUser, Purok, Sitio, TimbangRecord } from "@/Data/entities";
import { getAdminAttentionItems, summarizeAdminDashboard } from "@/Services/admin-dashboard";

type DashboardData = {
  users: ManagedUser[];
  barangays: Barangay[];
  puroks: Purok[];
  sitios: Sitio[];
  childRecords: Child[];
  timbang: TimbangRecord[];
};

const quickLinks = [
  { label: "Administration", href: "/admin" },
  { label: "Feedback", href: "/admin/feedback" },
  { label: "Household Profiling", href: "/worker-portfolio" },
];

const coverageHref = "/admin#community-locations";

export function AdminDashboard({ data, newFeedbackCount }: { data: DashboardData | null; newFeedbackCount: number | null }) {
  const summary = data ? summarizeAdminDashboard({ ...data, children: data.childRecords }) : null;
  const attention = getAdminAttentionItems(summary, newFeedbackCount);

  return <div className="admin-dashboard">
    <div className="admin-dashboard-grid">
      <section className="dashboard-section admin-attention-section" aria-labelledby="admin-attention-heading">
        <header><h2 id="admin-attention-heading">Needs attention</h2></header>
        {attention.length > 0 && <ul className="admin-attention-list">
          {attention.map(({ label, count, href }) => <li key={href}>
            <Link href={href}>
              <span><strong>{label}</strong>{count === null && <small>Count unavailable</small>}</span>
              {count !== null && <span className="admin-attention-count">{count.toLocaleString("en-PH")}</span>}
              <ArrowRight aria-hidden="true" />
            </Link>
          </li>)}
        </ul>}
        {summary && attention.length === 0 && <div className="dashboard-section-empty"><p>Nothing needs attention.</p></div>}
        {!summary && <div className="dashboard-section-empty admin-dashboard-retry">
          <p>Worker, coverage, and registry data could not be loaded.</p>
          <a href="/dashboard">Try again<ArrowRight aria-hidden="true" /></a>
        </div>}
      </section>
      <nav className="dashboard-section" aria-labelledby="admin-quick-links-heading">
        <header><h2 id="admin-quick-links-heading">Quick links</h2></header>
        <ul className="admin-quick-links">
          {quickLinks.map(({ label, href }) => <li key={href}><Link href={href}>{label}<ArrowRight aria-hidden="true" /></Link></li>)}
        </ul>
      </nav>
    </div>
    {data && summary && <AdminDashboardOverview data={data} summary={summary} />}
  </div>;
}

function AdminDashboardOverview({ data, summary }: { data: DashboardData; summary: ReturnType<typeof summarizeAdminDashboard> }) {
  const { users, barangays, puroks, sitios, childRecords, timbang } = data;
  return <>
    <dl className="admin-dashboard-totals" aria-label="Team and coverage totals">
      <div><dt>Active workers</dt><dd>{summary.activeWorkers}</dd><small>{summary.inactiveWorkers ? `${summary.inactiveWorkers} inactive` : `${users.length} accounts`}</small></div>
      <div><dt>Barangays</dt><dd>{barangays.length}</dd></div>
      <div><dt>Puroks</dt><dd>{puroks.length}</dd></div>
      <div><dt>Sitios</dt><dd>{sitios.length}</dd></div>
    </dl>
    <section className="admin-registry-summary" aria-labelledby="admin-records-heading">
      <header><h2 id="admin-records-heading">Registries</h2></header>
      {([{ href: "/", label: "Vitamin A & Deworming", records: childRecords, Icon: ClipboardList }, { href: "/operation-timbang", label: "Operation Timbang", records: timbang, Icon: Scale }]).map(({ href, label, records, Icon }) => <div className="admin-registry-row" key={href}>
        <span className="admin-registry-name"><Icon aria-hidden="true" /><strong>{label}</strong></span>
        <span className="admin-registry-count"><strong>{records.length}</strong> {records.length === 1 ? "record" : "records"}</span>
        <span className="admin-registry-sex"><span>{records.filter((record) => record.sex === "M").length} male</span><span>{records.filter((record) => record.sex === "F").length} female</span></span>
        <Link href={href} aria-label={`Open ${label}`}>Open registry<ArrowRight aria-hidden="true" /></Link>
      </div>)}
    </section>
    <section className="dashboard-section admin-coverage-section" aria-labelledby="admin-coverage-heading">
      <header>
        <h2 id="admin-coverage-heading">Barangay coverage</h2>
        <Link href={coverageHref} className="admin-dashboard-text-link">Manage coverage<ArrowRight aria-hidden="true" /></Link>
      </header>
      {summary.coverage.length ? <>
        <div className="admin-coverage-table-wrap" role="region" aria-label="Records and active workers by barangay" tabIndex={0}>
          <table className="admin-coverage-table">
            <caption className="sr-only">Registry records and active BHWs by barangay</caption>
            <thead><tr><th scope="col">Barangay</th><th scope="col">Active BHWs</th><th scope="col">Vitamin A &amp; Deworming</th><th scope="col">Timbang</th></tr></thead>
            <tbody>{summary.coverage.slice(0, 6).map((row) => <tr key={row.id}>
              <th scope="row">
                <Link href={`/?barangay=${encodeURIComponent(row.id)}`}>{row.name}</Link>
                <small>{row.puroks} {row.puroks === 1 ? "Purok" : "Puroks"}</small>
              </th>
              <td>{row.workers}</td><td>{row.children}</td><td>{row.timbang}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {summary.coverage.length > 6 && <footer>
          <span className="admin-dashboard-table-note">Showing 6 of {summary.coverage.length} barangays.</span>
          <Link href={coverageHref}>View all coverage<ArrowRight aria-hidden="true" /></Link>
        </footer>}
      </> : <div className="dashboard-section-empty"><p>Add your first Barangay in Administration.</p></div>}
    </section>
  </>;
}
