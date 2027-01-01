import { BrandIcon } from "@/Client/views/components/brand-icon";

export function ServiceUnavailable() {
  return <main className="auth-page login-page"><div className="auth-panel">
    <div className="auth-brand"><BrandIcon className="brand-mark" /><span><strong>BHW Records</strong><small>Minglanilla, Cebu</small></span></div>
    <p className="eyebrow">Service unavailable</p>
    <h1>The records service is offline.</h1>
    <p className="muted">We could not reach the BHW records API. Check your connection or try again in a moment.</p>
    <form method="get"><button className="primary-button" type="submit">Try again</button></form>
    <p className="auth-footnote">If this keeps happening, contact your administrator.</p>
  </div></main>;
}
