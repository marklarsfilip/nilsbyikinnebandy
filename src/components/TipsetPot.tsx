import { sek } from "../lib/tipset";

export function TipsetPot(props: {
  firstPrizeSek: number;
  secondPrizeSek: number;
  approvedTickets: number;
}) {
  return (
    <section class="tipset-pot tipset-pot--hero" aria-label="Prispott">
      <div class="tipset-pot-heading">
        <span class="tipset-coin-icon" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="17" stroke="currentColor" stroke-width="2.5"/><circle cx="20" cy="20" r="12" stroke="currentColor" stroke-width="1.5"/><path d="M23.7 14.7c-.8-.8-2-1.2-3.6-1.2-2.2 0-3.7 1.1-3.7 2.8 0 4 7.7 1.4 7.7 5.3 0 1.8-1.6 3.1-4 3.1-1.7 0-3.1-.6-4.1-1.7M20 11v18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </span>
        <span class="tipset-pot-title"><strong>PRISPOTT</strong><small>{props.approvedTickets} verifierade lappar</small></span>
      </div>
      <div class="pot-card pot-first"><span>1:A PRIS</span><strong>{sek(props.firstPrizeSek)}</strong></div>
      <div class="pot-card"><span>2:A PRIS</span><strong>{sek(props.secondPrizeSek)}</strong></div>
    </section>
  );
}
