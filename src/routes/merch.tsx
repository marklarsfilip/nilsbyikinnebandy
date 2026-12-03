import { Title, Meta } from "@solidjs/meta";
import { For, Show, createSignal, onMount } from "solid-js";
import { useCart, type Product } from "../lib/cart";
import { supabase, type MerchProductRow } from "../lib/supabase";

const price = (amount: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);

function ProductCard(props: { product: Product; index: number }) {
  const cart = useCart();
  const [size, setSize] = createSignal(props.product.sizes?.[1] ?? props.product.sizes?.[0]);
  const [added, setAdded] = createSignal(false);
  const [imageIndex, setImageIndex] = createSignal(0);
  const images = () => props.product.images ?? [];
  const inCart = () => cart.items().find((item) => item.id === props.product.id && item.size === size())?.quantity ?? 0;
  const selectedStock = () => props.product.stockBySize
    ? props.product.stockBySize[size() ?? ""] ?? 0
    : props.product.stock ?? 0;
  const unavailable = () => inCart() >= selectedStock();

  return (
    <article class="product-card">
      <div class={`product-art product-art-${props.index % 2}`}>
        <Show when={images().length > 0} fallback={<><img src="/images/nilsby-ik-logo.png" alt="" /><span>NILSBY IK</span></>}>
          <img class="product-gallery-image" src={images()[imageIndex()]} alt={`${props.product.name}, bild ${imageIndex() + 1} av ${images().length}`} />
          <Show when={images().length > 1}><div class="product-gallery-controls"><button type="button" aria-label="Föregående produktbild" onClick={() => setImageIndex((imageIndex() - 1 + images().length) % images().length)}>‹</button><span>{imageIndex() + 1} / {images().length}</span><button type="button" aria-label="Nästa produktbild" onClick={() => setImageIndex((imageIndex() + 1) % images().length)}>›</button></div></Show>
        </Show>
      </div>
      <div class="product-copy">
        <div class="product-title-row"><h2>{props.product.name}</h2><strong>{price(props.product.price)}</strong></div>
        <p>{props.product.description || "Officiell Nilsby IK-merch."}</p>
        {props.product.sizes?.length ? <label class="size-select">Storlek <select value={size()} onInput={(event) => setSize(event.currentTarget.value)}>{props.product.sizes.map((option) => <option value={option}>{option}</option>)}</select></label> : null}
        <p class={`stock-note ${selectedStock() <= 0 ? "is-empty" : ""}`}>{selectedStock() <= 0 ? "Slut i lager" : `${selectedStock()} i lager`}</p>
        <button class="button button-blue" disabled={unavailable()} onClick={() => { cart.addItem(props.product, size()); setAdded(true); }}>
          {unavailable() ? "Slut i lager" : added() ? "Tillagd i varukorgen ✓" : "Lägg i varukorgen"}<span>＋</span>
        </button>
      </div>
    </article>
  );
}

export default function MerchPage() {
  const [products, setProducts] = createSignal<Product[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [loadError, setLoadError] = createSignal("");

  onMount(async () => {
    if (!supabase) {
      setLoadError("Butiken är inte ansluten ännu.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("products")
      .select("id,name,description,price_sek,stock,stock_by_size,sizes,image_paths")
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .returns<Pick<MerchProductRow, "id" | "name" | "description" | "price_sek" | "stock" | "stock_by_size" | "sizes" | "image_paths">[]>();

    if (error) setLoadError("Produkterna kunde inte hämtas just nu.");
    else setProducts((data ?? []).map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price_sek,
      description: product.description,
      sizes: product.sizes,
      stock: product.stock,
      stockBySize: product.stock_by_size,
      images: (product.image_paths ?? []).map((path) => supabase!.storage.from("merch-products").getPublicUrl(path).data.publicUrl),
    })));
    setLoading(false);
  });

  return (
    <>
      <Title>Merch — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Officiell merch från Nilsby IK Innebandy." />
      <main class="page-content">
        <section class="page-heading merch-heading">
          <p class="eyebrow dark-eyebrow">NILSBY IK</p>
          <h1>MERCH.</h1>
          <p>Visa ditt stöd för Nilsby IK.</p>
        </section>
        <Show when={!loading()} fallback={<div class="empty-state-card"><h2>Laddar butiken.</h2><p>Hämtar aktuella produkter och lagerstatus.</p></div>}>
          <Show when={!loadError()} fallback={<div class="empty-state-card"><h2>Butiken är inte redo än.</h2><p>{loadError()}</p></div>}>
            <Show when={products().length > 0} fallback={<div class="empty-state-card"><h2>Vi fyller på butiken.</h2><p>Det finns inga produkter till försäljning just nu.</p></div>}>
              <section class="product-grid" aria-label="Produkter">
                <For each={products()}>{(product, index) => <ProductCard product={product} index={index()} />}</For>
              </section>
            </Show>
          </Show>
        </Show>
      </main>
    </>
  );
}
