import { Title, Meta } from "@solidjs/meta";
import { A } from "@solidjs/router";
import { For, Index, Show, createSignal, onMount } from "solid-js";
import { createStore, produce } from "solid-js/store";
import { supabase } from "../../lib/supabase";
import { PICKS, SWISH_NUMBER, matchDate, sek, type TipsetOverview, type TipsetPick } from "../../lib/tipset";

type Coupon = {
  key: number;
  firstName: string;
  lastName: string;
  phone: string;
  picks: (TipsetPick | "")[];
  tiebreaker: string;
};

type Submitted = { code: string; tickets: number; total: number };

let couponKey = 0;
const emptyCoupon = (matchCount: number, from?: Coupon): Coupon => ({
  key: ++couponKey,
  firstName: from?.firstName ?? "",
  lastName: from?.lastName ?? "",
  phone: from?.phone ?? "",
  picks: Array.from({ length: matchCount }, () => ""),
  tiebreaker: "",
});

const couponProblem = (coupon: Coupon) => {
  if (!coupon.firstName.trim() || !coupon.lastName.trim()) return "Fyll i för- och efternamn.";
  if (!/^\+?[0-9]{6,15}$/.test(coupon.phone.replace(/[^0-9+]/g, ""))) return "Fyll i ett giltigt mobilnummer.";
  const missing = coupon.picks.filter((pick) => !pick).length;
  if (missing) return `Välj 1, X eller 2 i ${missing === 1 ? "en match till" : `${missing} matcher till`}.`;
  if (!/^[0-9]{1,3}$/.test(coupon.tiebreaker.trim())) return "Svara på utslagsfrågan med ett antal mål.";
  return "";
};

export default function TipsetPage() {
  const [overview, setOverview] = createSignal<TipsetOverview | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [loadError, setLoadError] = createSignal("");
  const [coupons, setCoupons] = createStore<Coupon[]>([]);
  const [showErrors, setShowErrors] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [submitError, setSubmitError] = createSignal("");
  const [submitted, setSubmitted] = createSignal<Submitted | null>(null);
  const [paymentMarked, setPaymentMarked] = createSignal(false);
  const [qrImage, setQrImage] = createSignal("");
  const [qrLoading, setQrLoading] = createSignal(false);
  const [requestId, setRequestId] = createSignal("");

  const matchCount = () => overview()?.matches.length ?? 0;
  const total = () => coupons.length * (overview()?.price_sek ?? 0);

  const load = async () => {
    if (!supabase) {
      setLoadError("Tipset är inte anslutet ännu.");
      setLoading(false);
      return;
    }
    const { data, error } = await supabase.rpc("get_tipset_overview");
    if (error) setLoadError("Tipset kunde inte hämtas just nu.");
    else {
      setOverview(data as TipsetOverview | null);
      if (data && coupons.length === 0) setCoupons([emptyCoupon((data as TipsetOverview).matches.length)]);
    }
    setLoading(false);
  };

  onMount(load);

  const update = (index: number, change: (coupon: Coupon) => void) => {
    setCoupons(produce((list) => change(list[index])));
    setRequestId("");
  };

  const addCoupon = () => {
    setCoupons(produce((list) => list.push(emptyCoupon(matchCount(), list[list.length - 1]))));
    setRequestId("");
    setShowErrors(false);
    setSubmitError("");
  };

  const removeCoupon = (index: number) => {
    setCoupons(produce((list) => list.splice(index, 1)));
    setRequestId("");
  };

  const loadSwishQr = async (payment: Submitted) => {
    setQrLoading(true);
    try {
      const response = await fetch("https://mpc.getswish.net/qrg-swish/api/v1/prefilled", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: "png",
          payee: { value: Number(SWISH_NUMBER.replace(/\s/g, "")) },
          amount: { value: payment.total },
          message: { value: payment.code },
          size: 400,
        }),
      });
      if (!response.ok) return;
      const image = await response.blob();
      if (!image.type.startsWith("image/")) return;
      setQrImage(URL.createObjectURL(image));
    } catch {
      // The payment instructions remain available if the QR service is unavailable.
    } finally {
      setQrLoading(false);
    }
  };

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!supabase || busy()) return;
    if (coupons.some((coupon) => couponProblem(coupon))) {
      setShowErrors(true);
      setSubmitError("Någon lapp är inte komplett. Se markeringarna ovan.");
      return;
    }
    const idempotencyKey = requestId() || crypto.randomUUID();
    setRequestId(idempotencyKey);
    setBusy(true);
    setSubmitError("");
    const { data, error } = await supabase.rpc("submit_tipset_tickets", {
      p_request_id: idempotencyKey,
      p_tickets: coupons.map((coupon) => ({
        first_name: coupon.firstName.trim(),
        last_name: coupon.lastName.trim(),
        phone: coupon.phone.replace(/[^0-9+]/g, ""),
        picks: coupon.picks,
        tiebreaker_goals: coupon.tiebreaker.trim(),
      })),
    });
    if (error || !data?.purchase_code) {
      setSubmitError(error?.message.includes("TIPSET_CLOSED")
        ? "Tipset har stängt för nya lappar."
        : "Lapparna kunde inte skickas. Kontrollera uppgifterna och försök igen.");
    } else {
      const payment = { code: data.purchase_code, tickets: data.tickets, total: data.total_sek };
      setSubmitted(payment);
      void loadSwishQr(payment);
      setShowErrors(false);
      setRequestId("");
    }
    setBusy(false);
  };

  return (
    <>
      <Title>50/50-tipset — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Tippa Nilsby IK:s vårmatcher och stöd klubben." />
      <main class="page-content tipset-page">
        <div class="tipset-top-layout">
          <section class="page-heading compact-heading tipset-page-heading">
            <p class="eyebrow dark-eyebrow">STÖD NILSBY IK</p>
            <h1>50/50-<br /><em>TIPSET.</em></h1>
            <p>Tippa 1, X eller 2 i Nilsbys matcher efter nyår.</p>
          </section>
          <Show when={overview()}>
            {(round) => <section class="tipset-pot tipset-pot--hero" aria-label="Prispott">
              <div class="tipset-pot-heading">
                <span class="tipset-coin-icon" aria-hidden="true">
                  <svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="17" stroke="currentColor" stroke-width="2.5"/><circle cx="20" cy="20" r="12" stroke="currentColor" stroke-width="1.5"/><path d="M23.7 14.7c-.8-.8-2-1.2-3.6-1.2-2.2 0-3.7 1.1-3.7 2.8 0 4 7.7 1.4 7.7 5.3 0 1.8-1.6 3.1-4 3.1-1.7 0-3.1-.6-4.1-1.7M20 11v18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                </span>
                <span class="tipset-pot-title"><strong>PRISPOTT</strong><small>{round().approved_tickets} verifierade lappar</small></span>
              </div>
              <div class="pot-card pot-first"><span>1:A PRIS</span><strong>{sek(round().first_prize_sek)}</strong></div>
              <div class="pot-card"><span>2:A PRIS</span><strong>{sek(round().second_prize_sek)}</strong></div>
            </section>}
          </Show>
        </div>

        <Show when={!loading()} fallback={<div class="empty-state-card"><h2>Laddar tipset.</h2><p>Hämtar matcher och prispott.</p></div>}>
          <Show when={!loadError() && overview()} fallback={<div class="empty-state-card"><h2>Tipset är inte öppet.</h2><p>{loadError() || "Det finns ingen tipsomgång just nu."}</p></div>}>
            {(round) => <>
              <Show when={round().is_open}>
                <p class="tipset-deadline"><span>SISTA CHANSEN</span><strong>{matchDate(round().closes_at)}</strong></p>
              </Show>
              <A class="tipset-standings-link" href="/tipset/stallning">
                <span><small>Rättas match för match</small>Se ställningen och sök tippare</span>
                <b aria-hidden="true">→</b>
              </A>
              <Show when={round().is_open} fallback={<div class="empty-state-card"><h2>Tipset har stängt.</h2><p>Inga nya lappar tas emot efter att första matchen startat. Följ hur det går i ställningen.</p><A class="button button-blue" href="/tipset/stallning">TILL STÄLLNINGEN <span>→</span></A></div>}>
                <Show when={paymentMarked()} fallback={<form class="tipset-form" onSubmit={submit} novalidate>
                  <div class="tipset-form-intro">
                    <h2>FYLL I DINA LAPPAR</h2>
                    <p>{sek(round().price_sek)} per lapp. Varje lapp har eget namn och mobilnummer, så du kan köpa åt hela familjen.</p>
                  </div>

                  <Index each={coupons}>{(coupon, index) => {
                    const problem = () => (showErrors() ? couponProblem(coupon()) : "");
                    return (
                      <fieldset class="coupon" classList={{ "has-problem": !!problem() }}>
                        <legend>LAPP {index + 1}</legend>
                        <Show when={coupons.length > 1}>
                          <button type="button" class="coupon-remove" onClick={() => removeCoupon(index)} aria-label={`Ta bort lapp ${index + 1}`}>Ta bort</button>
                        </Show>
                        <div class="coupon-contact">
                          <label>Förnamn<input value={coupon().firstName} onInput={(e) => update(index, (c) => (c.firstName = e.currentTarget.value))} autocomplete="given-name" maxlength="60" /></label>
                          <label>Efternamn<input value={coupon().lastName} onInput={(e) => update(index, (c) => (c.lastName = e.currentTarget.value))} autocomplete="family-name" maxlength="80" /></label>
                          <label>Mobilnummer (Swish)<input type="tel" inputmode="tel" value={coupon().phone} onInput={(e) => update(index, (c) => (c.phone = e.currentTarget.value))} autocomplete="tel" maxlength="20" /></label>
                        </div>
                        <ol class="coupon-matches">
                          <For each={round().matches}>{(match, matchIndex) => (
                            <li>
                              <div class="coupon-match-info"><strong>{match.home_team} – {match.away_team}</strong><span>{matchDate(match.starts_at)}</span></div>
                              <div class="pick-group" role="radiogroup" aria-label={`${match.home_team} mot ${match.away_team}`}>
                                <For each={PICKS}>{(pick) => (
                                  <label class="pick">
                                    <input type="radio" name={`coupon-${coupon().key}-match-${match.position}`} value={pick} checked={coupon().picks[matchIndex()] === pick} onChange={() => update(index, (c) => (c.picks[matchIndex()] = pick))} />
                                    <span>{pick}</span>
                                  </label>
                                )}</For>
                              </div>
                            </li>
                          )}</For>
                        </ol>
                        <label class="coupon-tiebreaker">
                          <span>Utslagsfråga: hur många mål gör Nilsby IK sammanlagt i de här {matchCount()} matcherna?</span>
                          <input type="number" inputmode="numeric" min="0" max="300" step="1" value={coupon().tiebreaker} onInput={(e) => update(index, (c) => (c.tiebreaker = e.currentTarget.value))} />
                        </label>
                        <Show when={problem()}><p class="admin-error" role="alert">{problem()}</p></Show>
                      </fieldset>
                    );
                  }}</Index>

                  <button type="button" class="button button-light coupon-add" onClick={addCoupon} disabled={coupons.length >= 20}>LÄGG TILL EN LAPP <span>＋</span></button>

                  <div class="tipset-summary">
                    <p>{coupons.length} {coupons.length === 1 ? "lapp" : "lappar"} × {sek(round().price_sek)}<strong>{sek(total())}</strong></p>
                    <p class="payment-review-note">Efter att du skickat lapparna får du en kod att skriva som meddelande när du swishar till {SWISH_NUMBER}. Lapparna deltar när betalningen är verifierad.</p>
                    <Show when={submitError()}><p class="admin-error" role="alert">{submitError()}</p></Show>
                    <button type="submit" class="button button-blue" disabled={busy() || !supabase}>{busy() ? "SKICKAR…" : `SKICKA OCH BETALA ${sek(total())}`}<span>→</span></button>
                  </div>
                </form>}>
                  {() => <section class="empty-state-card order-complete tipset-complete tipset-confirmation" aria-live="polite">
                    <p class="eyebrow dark-eyebrow">BETALNING · {submitted()?.code}</p>
                    <h2>Tack för ditt tips!</h2>
                    <p>{submitted()?.tickets === 1 ? "Din tipslapp är inskickad" : `Dina ${submitted()?.tickets} tipslappar är inskickade`} och väntar på kontroll av Swish-betalningen.</p>
                    <p class="payment-review-note">Vi kontrollerar din Swish-betalning och dina tipslappar manuellt. När betalningen är godkänd visas lapparna i ställningen med ditt förnamn och efternamnsinitial. Följ dem på /tipset/stallning.</p>
                    <A class="button button-blue" href="/tipset/stallning">FÖLJ STÄLLNINGEN <span>→</span></A>
                  </section>}
                </Show>
              </Show>

              <Show when={submitted() && !paymentMarked()}>
                {(payment) => <div class="tipset-modal-backdrop">
                  <dialog class="tipset-payment-modal" ref={(element) => queueMicrotask(() => {
                    if (!element.isConnected || element.open) return;
                    try {
                      element.showModal();
                    } catch {
                      element.setAttribute("open", "");
                      element.closest(".tipset-modal-backdrop")?.classList.add("is-modal-fallback");
                    }
                  })} aria-labelledby="tipset-payment-title" onCancel={(event) => event.preventDefault()}>
                    <p class="eyebrow dark-eyebrow">50/50-TIPSET · {payment().code}</p>
                    <h2 id="tipset-payment-title">Swisha för att slutföra</h2>
                    <p>Öppna Swish och betala beloppet nedan till Nilsby IK. Skriv tipskoden som meddelande så hittar vi dina lappar.</p>
                    <Show when={qrImage()} fallback={<div class="tipset-qr-placeholder" aria-live="polite">{qrLoading() ? "Skapar Swish-QR…" : "QR-kod kunde inte hämtas. Använd uppgifterna nedan."}</div>}>
                      {(src) => <img class="tipset-swish-qr" src={src()} alt={`Swish QR-kod för ${sek(payment().total)} till Nilsby IK, meddelande ${payment().code}`} />}
                    </Show>
                    <div class="swish-details"><span>SWISHNUMMER</span><strong>{SWISH_NUMBER}</strong><span>BELOPP</span><strong>{sek(payment().total)}</strong><span>MEDDELANDE</span><strong>{payment().code}</strong></div>
                    <p class="payment-review-note">När du har swishat trycker du på ”Betalad”. Din betalning kontrolleras manuellt innan tipslapparna visas i ställningen.</p>
                    <button type="button" class="button button-blue tipset-paid-button" onClick={() => { setPaymentMarked(true); setCoupons([emptyCoupon(matchCount())]); window.scrollTo({ top: 0, behavior: "smooth" }); }}>BETALAD <span>→</span></button>
                  </dialog>
                </div>}
              </Show>
            </>}
          </Show>
        </Show>
      </main>
    </>
  );
}
