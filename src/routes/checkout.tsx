import { Title, Meta } from "@solidjs/meta";
import { createSignal } from "solid-js";
import { SiteLayout } from "../components/SiteLayout";
import { useCart } from "../lib/cart";

const price = (amount: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);

export default function CheckoutPage() {
  const cart = useCart();
  const [complete, setComplete] = createSignal(false);
  const [total, setTotal] = createSignal(0);

  const submitDemoOrder = (event: SubmitEvent) => {
    event.preventDefault();
    setTotal(cart.total());
    cart.clear();
    setComplete(true);
  };

  return (
    <>
      <Title>Checkout — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Demo-checkout för Nilsby IK-merch med Swish som tänkt betalningssätt." />
      <SiteLayout>
        <main class="page-content checkout-page">
          <section class="page-heading compact-heading">
            <p class="eyebrow dark-eyebrow">MERCH · DEMO</p>
            <h1>CHECK-<br /><em>OUT.</em></h1>
          </section>
          {complete() ? (
            <section class="empty-state-card order-complete">
              <p class="eyebrow dark-eyebrow">DEMOORDER</p>
              <h2>Orderflödet fungerar.</h2>
              <p>Varukorgens testsumma var {price(total())}. Ingen order har skickats och ingen betalning har genomförts.</p>
              <a class="button button-blue" href="/merch">TILLBAKA TILL MERCH <span>↗</span></a>
            </section>
          ) : cart.items().length === 0 ? (
            <div class="empty-state-card"><h2>Varukorgen är tom.</h2><p>Lägg till en exempelprodukt innan checkout.</p><a class="button button-blue" href="/merch">TILL MERCH <span>↗</span></a></div>
          ) : (
            <div class="checkout-layout">
              <form class="checkout-form" onSubmit={submitDemoOrder}>
                <h2>KONTAKTUPPGIFTER</h2>
                <label>Namn<input name="name" autocomplete="name" required /></label>
                <label>E-post<input type="email" name="email" autocomplete="email" required /></label>
                <label>Mobilnummer för Swish<input type="tel" name="phone" autocomplete="tel" inputmode="tel" required /></label>
                <fieldset class="payment-choice"><legend>BETALNING</legend><label><input type="radio" name="payment" value="swish" checked /> Swish <span>DEMO</span></label></fieldset>
                <p class="demo-notice">Demoläge: detta formulär ansluter inte till Swish. Inga pengar dras och ingen beställning skickas.</p>
                <button type="submit" class="button button-blue">SIMULERA SWISH-CHECKOUT <span>→</span></button>
              </form>
              <aside class="cart-summary checkout-summary">
                <h2>DIN VARUKORG</h2>
                <ForEachSummary items={cart.items()} />
                <p class="checkout-total">SUMMA <strong>{price(cart.total())}</strong></p>
              </aside>
            </div>
          )}
        </main>
      </SiteLayout>
    </>
  );
}

function ForEachSummary(props: { items: ReturnType<ReturnType<typeof useCart>["items"]> }) {
  return <ul class="checkout-items">{props.items.map((item) => <li><span>{item.quantity} × {item.name}{item.size ? ` (${item.size})` : ""}</span><strong>{price(item.quantity * item.price)}</strong></li>)}</ul>;
}
