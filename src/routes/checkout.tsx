import { Title, Meta } from "@solidjs/meta";
import { For, Show, createSignal } from "solid-js";
import { useCart } from "../lib/cart";
import { supabase } from "../lib/supabase";

const price = (amount: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);

type SubmittedOrder = { orderId: string; total: number };

export default function CheckoutPage() {
  const cart = useCart();
  const [submitted, setSubmitted] = createSignal<SubmittedOrder | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [errorMessage, setErrorMessage] = createSignal("");
  const [requestId, setRequestId] = createSignal("");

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
      setSubmitted({ orderId: data.orderId, total: data.total });
      cart.clear();
      setRequestId("");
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
        <Show when={submitted()}>
          <section class="empty-state-card order-complete">
            <p class="eyebrow dark-eyebrow">BESTÄLLNING · {submitted()!.orderId.slice(0, 8).toUpperCase()}</p>
            <h2>Swisha för att slutföra.</h2>
            <p>Beställningen är registrerad och lagret reserverat. Swisha <strong>{price(submitted()!.total)}</strong> till Nilsby IK på numret nedan. Ange ordernumret som meddelande.</p>
            <div class="swish-details"><span>SWISHNUMMER</span><strong>123 516 13 77</strong><span>MEDDELANDE</span><strong>{submitted()!.orderId.slice(0, 8).toUpperCase()}</strong></div>
            <p class="payment-review-note">Betalningen bekräftas manuellt när föreningen ser den på Swish-kontot. Du får ingen automatisk betalningsbekräftelse här.</p>
            <a class="button button-blue" href="/merch">TILLBAKA TILL MERCH <span>↗</span></a>
          </section>
        </Show>
        <Show when={!submitted() && cart.items().length === 0}>
          <div class="empty-state-card"><h2>Varukorgen är tom.</h2><p>Lägg till en produkt innan checkout.</p><a class="button button-blue" href="/merch">TILL MERCH <span>↗</span></a></div>
        </Show>
        <Show when={!submitted() && cart.items().length > 0}>
          <div class="checkout-layout">
            <form class="checkout-form" onSubmit={submitOrder}>
              <h2>KONTAKTUPPGIFTER</h2>
              <label>Namn<input name="name" autocomplete="name" minlength="2" maxlength="120" required /></label>
              <label>E-post<input type="email" name="email" autocomplete="email" maxlength="254" required /></label>
              <label>Mobilnummer<input type="tel" name="phone" autocomplete="tel" inputmode="tel" minlength="6" maxlength="30" required /></label>
              <fieldset class="payment-choice"><legend>BETALNING</legend><label><input type="radio" name="payment" value="swish" checked /> Swish <span>123 516 13 77</span></label></fieldset>
              <p class="payment-review-note">Efter beställningen swishar du summan och anger ordernumret. Nilsby IK bekräftar betalningen manuellt.</p>
              <Show when={errorMessage()}><p class="admin-error" role="alert">{errorMessage()}</p></Show>
              <button type="submit" class="button button-blue" disabled={busy() || !supabase}>{busy() ? "SKICKAR BESTÄLLNING…" : "LÄGG BESTÄLLNING"}<span>→</span></button>
              <Show when={!supabase}><p class="admin-error">Butiken är inte ansluten till Supabase i den här miljön.</p></Show>
            </form>
            <aside class="cart-summary checkout-summary">
              <h2>DIN VARUKORG</h2>
              <ForEachSummary items={cart.items()} />
              <p class="checkout-total">SUMMA <strong>{price(cart.total())}</strong></p>
            </aside>
          </div>
        </Show>
      </main>
    </>
  );
}

function ForEachSummary(props: { items: ReturnType<ReturnType<typeof useCart>["items"]> }) {
  return <ul class="checkout-items">{props.items.map((item) => <li><span>{item.quantity} × {item.name}{item.size ? ` (${item.size})` : ""}</span><strong>{price(item.quantity * item.price)}</strong></li>)}</ul>;
}
