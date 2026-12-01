import { Title, Meta } from "@solidjs/meta";
import { For } from "solid-js";
import { createSignal } from "solid-js";
import { SiteLayout } from "../components/SiteLayout";
import { useCart, type Product } from "../lib/cart";

const products: Product[] = [
  { id: "matchtroja", name: "Matchtröja", price: 349, description: "Provprodukt · storlekar S–XXL", sizes: ["S", "M", "L", "XL", "XXL"] },
  { id: "hoodie", name: "Huvtröja", price: 599, description: "Provprodukt · storlekar S–XXL", sizes: ["S", "M", "L", "XL", "XXL"] },
  { id: "halsduk", name: "Supporterhalsduk", price: 199, description: "Provprodukt · en storlek" },
];

const price = (amount: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);

function ProductCard(props: { product: Product; index: number }) {
  const cart = useCart();
  const [size, setSize] = createSignal(props.product.sizes?.[1] ?? props.product.sizes?.[0]);
  const [added, setAdded] = createSignal(false);

  return (
    <article class="product-card">
      <div class={`product-art product-art-${props.index}`} aria-hidden="true">
        <img src="/images/nilsby-ik-logo.png" alt="" />
        <span>NILSBY IK</span>
      </div>
      <div class="product-copy">
        <div class="product-title-row"><h2>{props.product.name}</h2><strong>{price(props.product.price)}</strong></div>
        <p>{props.product.description}</p>
        {props.product.sizes && <label class="size-select">Storlek <select value={size()} onInput={(event) => setSize(event.currentTarget.value)}>{props.product.sizes.map((option) => <option value={option}>{option}</option>)}</select></label>}
        <button class="button button-blue" onClick={() => { cart.addItem(props.product, size()); setAdded(true); }}>
          {added() ? "Tillagd i varukorgen ✓" : "Lägg i varukorgen"}<span>＋</span>
        </button>
      </div>
    </article>
  );
}

export default function MerchPage() {
  return (
    <>
      <Title>Merch — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Nilsby IK-merch." />
      <SiteLayout>
        <main class="page-content">
          <section class="page-heading merch-heading">
            <p class="eyebrow dark-eyebrow">NILSBY IK</p>
            <h1>MERCH.</h1>
            <p>Exempelprodukter och priser för att visa butikens flöde.</p>
            <span class="demo-label">DEMO · INTE FÖRSÄLJNING</span>
          </section>
          <section class="product-grid" aria-label="Exempelprodukter">
            <For each={products}>{(product, index) => <ProductCard product={product} index={index()} />}</For>
          </section>
        </main>
      </SiteLayout>
    </>
  );
}
