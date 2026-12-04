import { Title, Meta } from "@solidjs/meta";
import { Show, createEffect, createSignal, onCleanup } from "solid-js";
import QRCode from "qrcode";
import { useCart } from "../lib/cart";
import { supabase } from "../lib/supabase";

const price = (amount: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);
const SWISH_NUMBER = "1235161377";
type SubmittedOrder = { orderId: string; total: number; paymentUrl: string };

export default function CheckoutPage() {
  const cart = useCart();
  const [submitted, setSubmitted] = createSignal<SubmittedOrder | null>(null);
  const [confirmed, setConfirmed] = createSignal(false);
  const [qrImage, setQrImage] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [errorMessage, setErrorMessage] = createSignal("");
  const [requestId, setRequestId] = createSignal("");

  createEffect(() => {
    const order = submitted();
    if (!order) { setQrImage(""); return; }
    let active = true;
    onCleanup(() => { active = false; });
    void QRCode.toDataURL(order.paymentUrl, { width: 280, margin: 2, errorCorrectionLevel: "M" })
      .then((image) => { if (active) setQrImage(image); })
      .catch(() => { if (active) setQrImage(""); });
  });

  createEffect(() => {
    if (!submitted() || confirmed()) return;
    const dialog = document.querySelector<HTMLDialogElement>(".merch-payment-modal");
    if (!dialog || dialog.open) return;
    queueMicrotask(() => {
      if (!dialog.isConnected || dialog.open) return;
      try { dialog.showModal(); }
      catch {
        dialog.setAttribute("open", "");
        dialog.closest(".tipset-modal-backdrop")?.classList.add("is-modal-fallback");
      }
    });
  });

  const orderAction = async (action: "cancel" | "mark_paid") => {
    const order = submitted();
    if (!supabase || !order || busy()) return;
    setBusy(true);
    setErrorMessage("");
    const { data, error } = await supabase.functions.invoke("create-merch-order", {
      body: { action, orderId: order.orderId, requestId: requestId() },
    });
    if (error || !data?.ok) {
      setErrorMessage(data?.error ?? (action === "cancel"
        ? "Betalningen kunde inte avbrytas just nu. Försök igen."
        : "Vi kunde inte registrera din betalningsanmälan. Om du redan har swishat ska du inte betala igen."));
      setBusy(false);
      return;
    }
    if (action === "cancel") {
      document.querySelector<HTMLDialogElement>(".merch-payment-modal")?.close();
      setSubmitted(null);
      setRequestId("");
    } else {
      setConfirmed(true);
      cart.clear();
      document.querySelector<HTMLDialogElement>(".merch-payment-modal")?.close();
    }
    setBusy(false);
  };

  const submitOrder = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!supabase || busy()) return;
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    const idempotencyKey = requestId() || crypto.randomUUID();
    setRequestId(idempotencyKey);
    setBusy(true);
    setErrorMessage("");

    const { data, error } = await supabase.functions.invoke("create-merch-order", {
      body: {
        requestId: idempotencyKey,
        name: String(values.get("name") ?? ""),
        email: String(values.get("email") ?? ""),
        phone: String(values.get("phone") ?? ""),
        items: cart.items().map((item) => ({ id: item.id, size: item.size ?? null, quantity: item.quantity })),
      },
    });

    if (error || !data?.orderId || typeof data.total !== "number") {
      setErrorMessage(data?.error ?? "Beställningen kunde inte skickas. Kontrollera varukorgen och försök igen.");
    } else {
      const code = data.orderId.slice(0, 8).toUpperCase();
      const payment = new URL("https://app.swish.nu/1/p/sw/");
      payment.searchParams.set("sw", SWISH_NUMBER);
      payment.searchParams.set("amt", String(data.total));
      payment.searchParams.set("msg", code);
      setSubmitted({ orderId: data.orderId, total: data.total, paymentUrl: payment.toString() });
    }
    setBusy(false);
  };

  return (
    <>
      <Title>Checkout — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Beställ Nilsby IK-merch och betala med Swish." />
      <main class="page-content checkout-page">
        <section class="page-heading compact-heading">
          <p class="eyebrow dark-eyebrow">MERCH · SWISH</p>
          <h1>CHECK-<br /><em>OUT.</em></h1>
        </section>
        <Show when={confirmed()}>
          <section class="empty-state-card order-complete">
            <p class="eyebrow dark-eyebrow">BETALNING · {submitted()?.orderId.slice(0, 8).toUpperCase()}</p>
            <h2>Tack för din beställning!</h2>
            <p>Vi har noterat att du har swishat. Din betalning och merchbeställning kontrolleras manuellt av Nilsby IK.</p>
            <p class="payment-review-note">Beställningen behandlas när Swish-betalningen har verifierats. Vi kontaktar dig om vi behöver något mer.</p>
            <a class="button button-blue" href="/merch">TILLBAKA TILL MERCH <span>↗</span></a>
          </section>
        </Show>
        <Show when={!submitted() && !confirmed() && cart.items().length === 0}>
          <div class="empty-state-card"><h2>Varukorgen är tom.</h2><p>Lägg till en produkt innan checkout.</p><a class="button button-blue" href="/merch">TILL MERCH <span>↗</span></a></div>
        </Show>
        <Show when={!submitted() && !confirmed() && cart.items().length > 0}>
          <div class="checkout-layout">
            <form class="checkout-form" onSubmit={submitOrder}>
              <h2>KONTAKTUPPGIFTER</h2>
              <label>Namn<input name="name" autocomplete="name" minlength="2" maxlength="120" required /></label>
              <label>E-post<input type="email" name="email" autocomplete="email" maxlength="254" required /></label>
              <label>Mobilnummer<input type="tel" name="phone" autocomplete="tel" inputmode="tel" minlength="6" maxlength="30" required /></label>
              <fieldset class="payment-choice"><legend>BETALNING</legend><label><input type="radio" name="payment" value="swish" checked /> Swish <span>123 516 13 77</span></label></fieldset>
              <p class="payment-review-note">När du fortsätter reserveras varorna och du får instruktioner för Swish. Ordern skickas för manuell kontroll först när du bekräftar att du har betalat.</p>
              <Show when={errorMessage()}><p class="admin-error" role="alert">{errorMessage()}</p></Show>
              <button type="submit" class="button button-blue" disabled={busy() || !supabase}>{busy() ? "SKICKAR BESTÄLLNING…" : "SKICKA IN OCH BETALA"}<span>→</span></button>
              <Show when={!supabase}><p class="admin-error">Butiken är inte ansluten till Supabase i den här miljön.</p></Show>
            </form>
            <aside class="cart-summary checkout-summary">
              <h2>DIN VARUKORG</h2>
              <ForEachSummary items={cart.items()} />
              <p class="checkout-total">SUMMA <strong>{price(cart.total())}</strong></p>
            </aside>
          </div>
        </Show>
        <Show when={submitted() && !confirmed()}>
          <div class="tipset-modal-backdrop">
            <dialog class="tipset-payment-modal merch-payment-modal" aria-labelledby="merch-payment-title" onCancel={(event) => event.preventDefault()}>
              <p class="eyebrow dark-eyebrow">MERCHORDER · {submitted()!.orderId.slice(0, 8).toUpperCase()}</p>
              <h2 id="merch-payment-title">Swisha för att slutföra</h2>
              <p>Betala beloppet till Nilsby IK och skriv orderkoden som meddelande.</p>
              <div class="tipset-desktop-payment">
                <Show when={qrImage()} fallback={<div class="tipset-qr-placeholder" aria-live="polite">Skapar Swish-QR…</div>}>
                  {(src) => <img class="tipset-swish-qr" src={src()} alt={`QR-kod för Swish-betalning ${price(submitted()!.total)}, order ${submitted()!.orderId.slice(0, 8).toUpperCase()}`} />}
                </Show>
                <p class="tipset-qr-hint">Skanna koden med mobilens kamera för att öppna betalningen i Swish.</p>
              </div>
              <div class="swish-details"><span>SWISHNUMMER</span><strong>123 516 13 77</strong><span>BELOPP</span><strong>{price(submitted()!.total)}</strong><span>MEDDELANDE</span><strong>{submitted()!.orderId.slice(0, 8).toUpperCase()}</strong></div>
              <p class="payment-review-note">När du har swishat trycker du på ”Jag har betalat”. Vi kontrollerar betalningen manuellt. Om du avbryter frigörs varorna.</p>
              <Show when={errorMessage()}><p class="admin-error" role="alert">{errorMessage()}</p></Show>
              <a class="button button-blue tipset-mobile-payment" href={submitted()!.paymentUrl}>ÖPPNA SWISH OCH BETALA <span>→</span></a>
              <div class="tipset-payment-actions">
                <button type="button" class="button button-light tipset-cancel-payment" disabled={busy()} onClick={() => void orderAction("cancel")}>AVBRYT BETALNING</button>
                <button type="button" class="button button-blue tipset-paid-button" disabled={busy()} onClick={() => void orderAction("mark_paid")}>{busy() ? "SPARAR…" : "JAG HAR BETALAT"}<span>→</span></button>
              </div>
            </dialog>
          </div>
        </Show>
      </main>
    </>
  );
}

function ForEachSummary(props: { items: ReturnType<ReturnType<typeof useCart>["items"]> }) {
  return <ul class="checkout-items">{props.items.map((item) => <li><span>{item.quantity} × {item.name}{item.size ? ` (${item.size})` : ""}</span><strong>{price(item.quantity * item.price)}</strong></li>)}</ul>;
}
