import { Title, Meta } from "@solidjs/meta";
import { For, Show } from "solid-js";
import { useCart } from "../lib/cart";

const price = (amount: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);

export default function CartPage() {
  const cart = useCart();

  return (
    <>
      <Title>Varukorg — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Varukorg för Nilsby IK-merch." />
        <main class="page-content">
          <section class="page-heading compact-heading">
            <p class="eyebrow dark-eyebrow">MERCH</p>
            <h1>VARU-<br /><em>KORG.</em></h1>
          </section>
          <Show when={cart.items().length > 0} fallback={<div class="empty-state-card"><h2>Varukorgen är tom.</h2><p>Se aktuella produkter i merchbutiken.</p><a class="button button-blue" href="/merch">TILL MERCH <span>↗</span></a></div>}>
            <div class="cart-layout">
              <section class="cart-lines" aria-label="Varor i varukorgen">
                <For each={cart.items()}>{(item) => <article class="cart-line">
                  <img src={item.images?.[0] ?? "/images/nilsby-ik-logo.png"} alt={item.images?.length ? item.name : ""} />
                  <div class="cart-line-info"><h2>{item.name}</h2><p>{item.size ? `Storlek ${item.size}` : "En storlek"}</p><strong>{price(item.price)}</strong></div>
                  <div class="quantity-control" aria-label={`Antal ${item.name}`}>
                    <button aria-label="Minska antal" onClick={() => cart.setQuantity(item.id, item.size, item.quantity - 1)} disabled={item.quantity <= 1}>−</button>
                    <span>{item.quantity}</span>
                    <button aria-label="Öka antal" onClick={() => cart.setQuantity(item.id, item.size, item.quantity + 1)} disabled={item.quantity >= (item.stockBySize ? item.stockBySize[item.size ?? ""] ?? 0 : item.stock ?? Number.POSITIVE_INFINITY)}>＋</button>
                  </div>
                  <button class="remove-line" onClick={() => cart.removeItem(item.id, item.size)}>Ta bort</button>
                </article>}</For>
              </section>
              <aside class="cart-summary">
                <p>SUMMA <strong>{price(cart.total())}</strong></p>
                <p class="summary-note">Frakt tillkommer vid behov.</p>
                <a class="button button-blue" href="/checkout">TILL CHECKOUT <span>→</span></a>
              </aside>
            </div>
          </Show>
        </main>
    </>
  );
}
