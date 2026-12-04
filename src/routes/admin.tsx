import { Title, Meta } from "@solidjs/meta";
import { For, Show, createSignal, onMount } from "solid-js";
import type { Session } from "@supabase/supabase-js";
import { supabase, type MerchOrderRow, type MerchProductRow } from "../lib/supabase";
import { TipsetAdmin } from "../components/TipsetAdmin";

type Section = "products" | "orders" | "tipset";
type PaymentFilter = "all" | "pending" | "approved" | "rejected";

const money = (amount: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);
const dateTime = (value: string) => new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const parseSizes = (value: string) => value.split(",").map((size) => size.trim()).filter(Boolean);

export default function AdminPage() {
  const [session, setSession] = createSignal<Session | null>(null);
  const [checking, setChecking] = createSignal(true);
  const [isAdmin, setIsAdmin] = createSignal(false);
  const [loginError, setLoginError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [notice, setNotice] = createSignal("");
  const [section, setSection] = createSignal<Section>("products");
  const [paymentFilter, setPaymentFilter] = createSignal<PaymentFilter>("all");
  const [products, setProducts] = createSignal<MerchProductRow[]>([]);
  const [orders, setOrders] = createSignal<MerchOrderRow[]>([]);
  const [loadingData, setLoadingData] = createSignal(false);
  const [dataError, setDataError] = createSignal("");
  const [editing, setEditing] = createSignal<MerchProductRow | null>(null);
  const [name, setName] = createSignal("");
  const [description, setDescription] = createSignal("");
  const [price, setPrice] = createSignal("");
  const [variantStocks, setVariantStocks] = createSignal<Record<string, string>>({ "": "0" });
  const [sizes, setSizes] = createSignal("");
  const [active, setActive] = createSignal(true);
  const [newImages, setNewImages] = createSignal<File[]>([]);
  const [imagePaths, setImagePaths] = createSignal<string[]>([]);

  const checkAdmin = async (currentSession: Session | null) => {
    setSession(currentSession);
    setIsAdmin(false);
    if (!currentSession || !supabase) {
      setChecking(false);
      return;
    }
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", currentSession.user.id)
      .maybeSingle();
    const allowed = !error && data?.role === "admin";
    setIsAdmin(allowed);
    setChecking(false);
    if (allowed) await loadProducts();
  };

  const loadProducts = async () => {
    if (!supabase) return;
    setLoadingData(true);
    setDataError("");
    const { data, error } = await supabase
      .from("products")
      .select("id,name,description,price_sek,stock,stock_by_size,sizes,image_paths,active,sort_order,created_at,updated_at")
      .order("sort_order", { ascending: true })
      .returns<MerchProductRow[]>();
    if (error) setDataError("Produkterna kunde inte hämtas.");
    else setProducts(data ?? []);
    setLoadingData(false);
  };

  const loadOrders = async () => {
    if (!supabase) return;
    setLoadingData(true);
    setDataError("");
    const { data, error } = await supabase
      .from("orders")
      .select("id,customer_name,customer_email,customer_phone,items,total_sek,payment_status,payment_approved_by,payment_confirmation_source,payment_approved_at,customer_marked_paid_at,order_status,created_at")
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<MerchOrderRow[]>();
    if (error) setDataError("Ordrarna kunde inte hämtas.");
    else setOrders(data ?? []);
    setLoadingData(false);
  };

  onMount(async () => {
    if (!supabase) {
      setLoginError("Supabase är inte konfigurerat. Lägg till projektets URL och publishable key i miljövariablerna.");
      setChecking(false);
      return;
    }
    const { data } = await supabase.auth.getSession();
    await checkAdmin(data.session);
  });

  const signIn = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    setBusy(true);
    setLoginError("");
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(values.get("email") ?? "").trim(),
      password: String(values.get("password") ?? ""),
    });
    if (error) setLoginError("Inloggningen misslyckades. Kontrollera uppgifterna eller att kontot har adminbehörighet.");
    else await checkAdmin(data.session);
    setBusy(false);
  };

  const resetProductForm = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setPrice("");
    setVariantStocks({ "": "0" });
    setSizes("");
    setActive(true);
    setNewImages([]);
    setImagePaths([]);
  };

  const editProduct = (product: MerchProductRow) => {
    setEditing(product);
    setName(product.name);
    setDescription(product.description);
    setPrice(String(product.price_sek));
    setSizes(product.sizes.join(", "));
    setVariantStocks(Object.fromEntries(Object.entries(product.stock_by_size ?? { "": product.stock }).map(([size, quantity]) => [size, String(quantity)])));
    setActive(product.active);
    setImagePaths(product.image_paths ?? []);
    setNewImages([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveProduct = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!supabase) return;
    const cleanName = name().trim();
    const numericPrice = Number(price());
    const productSizes = parseSizes(sizes());
    const keys = productSizes.length ? productSizes : [""];
    const stockMap: Record<string, number> = {};
    for (const key of keys) {
      const rawQuantity = variantStocks()[key] ?? "0";
      const quantity = Number(rawQuantity);
      if (rawQuantity.trim() === "" || !Number.isInteger(quantity) || quantity < 0) {
        setNotice("Ange ett heltalslager på noll eller högre för varje variant.");
        return;
      }
      stockMap[key] = quantity;
    }
    if (new Set(productSizes).size !== productSizes.length) {
      setNotice("Varje storleksvariant måste vara unik.");
      return;
    }
    if (!cleanName || !Number.isInteger(numericPrice) || numericPrice < 0) {
      setNotice("Ange ett produktnamn och ett heltalspris som är noll eller högre.");
      return;
    }

    const values = {
      name: cleanName,
      description: description().trim(),
      price_sek: numericPrice,
      stock: Object.values(stockMap).reduce((sum, quantity) => sum + quantity, 0),
      stock_by_size: stockMap,
      sizes: productSizes,
      active: active(),
      updated_at: new Date().toISOString(),
    };
    setBusy(true);
    setNotice("");
    const current = editing();
    const result = current
      ? await supabase.from("products").update(values).eq("id", current.id).select("id").single()
      : await supabase.from("products").insert(values).select("id").single();
    if (result.error || !result.data) setNotice("Produkten kunde inte sparas. Kontrollera fälten och försök igen.");
    else {
      const productId = result.data.id as string;
      let paths = [...imagePaths()];
      let imageWarning = "";
      const files = newImages();
      if (files.length) {
        setNotice("Laddar upp produktbilder…");
        const uploaded = await Promise.all(files.map(async (file) => {
          const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
          const path = `${productId}/${crypto.randomUUID()}.${extension}`;
          const { error } = await supabase!.storage.from("merch-products").upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
          return error ? null : path;
        }));
        const successful = uploaded.filter((path): path is string => path !== null);
        paths = [...paths, ...successful];
        if (successful.length !== files.length) {
          imageWarning = " Några bilder kunde inte laddas upp. Kontrollera filtyp och maxstorlek 8 MB.";
        }
      }
      const { error: pathsError } = await supabase.from("products").update({ image_paths: paths, updated_at: new Date().toISOString() }).eq("id", productId);
      if (pathsError) imageWarning = " Bilderna kunde inte kopplas till produkten.";
      if (current && !pathsError) {
        const removed = current.image_paths.filter((path) => !paths.includes(path));
        if (removed.length) await supabase.storage.from("merch-products").remove(removed);
      }
      setNotice((current ? "Produkten har uppdaterats." : "Produkten har lagts till.") + imageWarning);
      resetProductForm();
      await loadProducts();
    }
    setBusy(false);
  };

  const toggleProduct = async (product: MerchProductRow) => {
    if (!supabase) return;
    const { error } = await supabase.from("products").update({ active: !product.active, updated_at: new Date().toISOString() }).eq("id", product.id);
    if (error) setNotice("Produktens publiceringsstatus kunde inte ändras.");
    else await loadProducts();
  };

  const deleteProduct = async (product: MerchProductRow) => {
    if (!supabase || !window.confirm(`Ta bort ${product.name} permanent?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", product.id);
    if (error) setNotice("Produkten kunde inte tas bort.");
    else {
      if (product.image_paths?.length) await supabase.storage.from("merch-products").remove(product.image_paths);
      setNotice(`${product.name} har tagits bort.`);
      if (editing()?.id === product.id) resetProductForm();
      await loadProducts();
    }
  };

  const changePayment = async (order: MerchOrderRow, status: "approved" | "rejected") => {
    if (!supabase || !session()) return;
    if (status === "approved" && !window.confirm("Har betalningen kontrollerats på föreningens Swish-konto?")) return;
    const updates = status === "approved"
      ? { payment_status: status, payment_approved_at: new Date().toISOString(), payment_approved_by: session()!.user.id, payment_confirmation_source: "manual" as const }
      : { payment_status: status, order_status: "cancelled" as const, payment_approved_at: null, payment_approved_by: null, payment_confirmation_source: "manual" as const };
    const { error } = await supabase.from("orders").update(updates).eq("id", order.id);
    if (error) setDataError("Betalningsstatusen kunde inte ändras.");
    else await loadOrders();
  };

  const changeOrderStatus = async (order: MerchOrderRow, status: MerchOrderRow["order_status"]) => {
    if (!supabase) return;
    const updates = status === "cancelled" && order.payment_status === "pending"
      ? { order_status: status, payment_status: "rejected" as const, payment_confirmation_source: "manual" as const }
      : { order_status: status };
    const { error } = await supabase.from("orders").update(updates).eq("id", order.id);
    if (error) setDataError("Orderstatusen kunde inte ändras.");
    else await loadOrders();
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
    setProducts([]);
    setOrders([]);
  };

  const visibleOrders = () => paymentFilter() === "all" ? orders() : orders().filter((order) => order.payment_status === paymentFilter());

  return (
    <>
      <Title>Administration — Nilsby IK</Title>
      <Meta name="robots" content="noindex,nofollow" />
      <main class="page-content admin-page">
        <section class="page-heading compact-heading">
          <p class="eyebrow dark-eyebrow">NILSBY IK · BUTIK &amp; TIPSET</p>
          <h1>ADMIN.</h1>
          <p>Produkter, lager, beställningar och 50/50-tipset.</p>
        </section>

        <Show when={!checking()} fallback={<div class="empty-state-card"><h2>Kontrollerar åtkomst.</h2><p>Vänta lite.</p></div>}>
          <Show when={!session()}>
            <form class="admin-login" onSubmit={signIn}>
              <h2>ADMININLOGGNING</h2>
              <p>Logga in med det administratörskonto som har lagts till i Supabase.</p>
              <label>E-post<input name="email" type="email" autocomplete="username" required /></label>
              <label>Lösenord<input name="password" type="password" autocomplete="current-password" required /></label>
              <Show when={loginError()}><p class="admin-error" role="alert">{loginError()}</p></Show>
              <button class="button button-blue" type="submit" disabled={busy()}>{busy() ? "LOGGAR IN…" : "LOGGA IN"}<span>→</span></button>
            </form>
          </Show>

          <Show when={session() && !isAdmin()}>
            <section class="empty-state-card admin-denied"><h2>Ingen adminbehörighet.</h2><p>Kontot är inloggat men saknar rollen admin i Supabase.</p><button class="button button-blue" onClick={signOut}>LOGGA UT</button></section>
          </Show>

          <Show when={isAdmin()}>
            <section class="admin-workspace">
              <header class="admin-toolbar">
                <nav aria-label="Administration">
                  <button classList={{ "is-selected": section() === "products" }} onClick={() => { setSection("products"); void loadProducts(); }}>Produkter</button>
                  <button classList={{ "is-selected": section() === "orders" }} onClick={() => { setSection("orders"); void loadOrders(); }}>Beställningar</button>
                  <button classList={{ "is-selected": section() === "tipset" }} onClick={() => setSection("tipset")}>50/50-tipset</button>
                </nav>
                <button class="admin-signout" onClick={signOut}>Logga ut</button>
              </header>

              <Show when={section() !== "tipset" && notice()}><p class="admin-notice" role="status">{notice()}</p></Show>
              <Show when={section() !== "tipset" && dataError()}><p class="admin-error" role="alert">{dataError()}</p></Show>

              <Show when={section() === "tipset" && session()}>
                {(currentSession) => <TipsetAdmin session={currentSession()} />}
              </Show>

              <Show when={section() === "products"}>
                <div class="admin-products-layout">
                  <form class="admin-product-form" onSubmit={saveProduct}>
                    <p class="eyebrow dark-eyebrow">{editing() ? "REDIGERA PRODUKT" : "NY PRODUKT"}</p>
                    <h2>{editing() ? "UPPDATERA." : "LÄGG TILL."}</h2>
                    <label>Produktnamn<input value={name()} onInput={(event) => setName(event.currentTarget.value)} maxlength="120" required /></label>
                    <label>Beskrivning<textarea value={description()} onInput={(event) => setDescription(event.currentTarget.value)} rows="3" /></label>
                    <div class="admin-fields-row">
                      <label>Pris (kr)<input type="number" min="0" step="1" value={price()} onInput={(event) => setPrice(event.currentTarget.value)} required /></label>
                    </div>
                    <label>Storlekar <small>Skriv separerade med kommatecken. Lämna tomt för en storlek.</small><input placeholder="S, M, L, XL" value={sizes()} onInput={(event) => setSizes(event.currentTarget.value)} /></label>
                    <fieldset class="admin-variant-stock"><legend>Lager per variant</legend>
                      <For each={parseSizes(sizes()).length ? parseSizes(sizes()) : [""]}>{(variant) => <label>{variant || "En storlek"}<input type="number" min="0" step="1" value={variantStocks()[variant] ?? "0"} onInput={(event) => setVariantStocks({ ...variantStocks(), [variant]: event.currentTarget.value })} required /></label>}</For>
                    </fieldset>
                    <fieldset class="admin-image-fieldset"><legend>Produktbilder</legend><p>JPG, PNG, WebP eller AVIF. Max 8 MB per bild.</p>
                      <Show when={imagePaths().length > 0}><div class="admin-image-list"><For each={imagePaths()}>{(path) => { const url = supabase!.storage.from("merch-products").getPublicUrl(path).data.publicUrl; return <div class="admin-image-preview"><img src={url} alt="Produktbild" /><button type="button" aria-label="Ta bort bild" onClick={() => setImagePaths(imagePaths().filter((item) => item !== path))}>×</button></div>; }}</For></div></Show>
                      <Show when={newImages().length > 0}><ul class="admin-pending-images"><For each={newImages()}>{(file, index) => <li>{file.name} <button type="button" onClick={() => setNewImages(newImages().filter((_, itemIndex) => itemIndex !== index()))}>Ta bort</button></li>}</For></ul></Show>
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(event) => { const files = Array.from(event.currentTarget.files ?? []); const valid = files.filter((file) => file.size <= 8 * 1024 * 1024 && ["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)); setNewImages([...newImages(), ...valid]); event.currentTarget.value = ""; if (valid.length !== files.length) setNotice("Vissa bilder hoppades över. Använd JPG, PNG, WebP eller AVIF under 8 MB."); }} /></fieldset>
                    <label class="admin-checkbox"><input type="checkbox" checked={active()} onChange={(event) => setActive(event.currentTarget.checked)} /> Synlig i merchbutiken</label>
                    <div class="admin-form-actions">
                      <button class="button button-blue" type="submit" disabled={busy()}>{busy() ? "SPARAR…" : editing() ? "SPARA ÄNDRINGAR" : "SKAPA PRODUKT"}</button>
                      <Show when={editing()}><button class="button button-light" type="button" onClick={resetProductForm}>AVBRYT</button></Show>
                    </div>
                  </form>

                  <section class="admin-list-panel">
                    <div class="admin-list-heading"><div><p class="eyebrow dark-eyebrow">SORTIMENT</p><h2>PRODUKTER <span>{products().length}</span></h2></div><button class="button button-light" onClick={loadProducts}>UPPDATERA</button></div>
                    <Show when={!loadingData()} fallback={<p class="admin-empty">Hämtar produkter…</p>}>
                      <Show when={products().length > 0} fallback={<p class="admin-empty">Inga produkter ännu. Lägg till den första i formuläret.</p>}>
                        <div class="admin-product-list">
                          <For each={products()}>{(product) => <article class="admin-product-row">
                            <div class="admin-product-main"><span classList={{ "admin-dot": true, "is-inactive": !product.active }} aria-hidden="true" /><div><h3>{product.name}</h3><p>{money(product.price_sek)} · Lager: <strong>{product.stock}</strong> ({Object.entries(product.stock_by_size ?? {}).map(([variant, quantity]) => `${variant || "En storlek"}: ${quantity}`).join(", ")}) · {product.image_paths?.length ?? 0} bilder</p></div></div>
                            <span class={`admin-badge ${product.active ? "is-active" : "is-inactive"}`}>{product.active ? "Synlig" : "Dold"}</span>
                            <div class="admin-row-actions"><button onClick={() => editProduct(product)}>Redigera</button><button onClick={() => void toggleProduct(product)}>{product.active ? "Dölj" : "Visa"}</button><button class="is-danger" onClick={() => void deleteProduct(product)}>Ta bort</button></div>
                          </article>}</For>
                        </div>
                      </Show>
                    </Show>
                  </section>
                </div>
              </Show>

              <Show when={section() === "orders"}>
                <section class="admin-orders-panel">
                  <div class="admin-list-heading"><div><p class="eyebrow dark-eyebrow">SWISH</p><h2>BESTÄLLNINGAR <span>{orders().length}</span></h2></div><button class="button button-light" onClick={loadOrders}>UPPDATERA</button></div>
                  <div class="order-filters" aria-label="Filtrera betalstatus">
                    <For each={[["all", "Alla"], ["pending", "Inväntar betalning"], ["approved", "Betalda"], ["rejected", "Avvisade"]] as [PaymentFilter, string][]}>{([value, label]) => <button classList={{ "is-selected": paymentFilter() === value }} onClick={() => setPaymentFilter(value)}>{label}</button>}</For>
                  </div>
                  <p class="payment-review-note">En betalning markeras som godkänd först när den har kontrollerats på föreningens Swish-konto.</p>
                  <Show when={!loadingData()} fallback={<p class="admin-empty">Hämtar beställningar…</p>}>
                    <Show when={visibleOrders().length > 0} fallback={<p class="admin-empty">Inga beställningar i den här vyn.</p>}>
                      <div class="admin-order-list">
                        <For each={visibleOrders()}>{(order) => <article class="admin-order-card">
                          <header class="admin-order-head"><div><p class="eyebrow dark-eyebrow">ORDER · {order.id.slice(0, 8).toUpperCase()}</p><h3>{order.customer_name}</h3><p>{dateTime(order.created_at)}</p></div><strong>{money(order.total_sek)}</strong></header>
                          <div class="admin-customer"><a href={`mailto:${order.customer_email}`}>{order.customer_email}</a><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a></div>
                          <ul class="admin-order-items"><For each={order.items}>{(item) => <li><span>{item.quantity} × {item.name}{item.size ? ` (${item.size})` : ""}</span><strong>{money(item.quantity * item.price)}</strong></li>}</For></ul>
                          <div class="admin-order-controls"><div><span class={`admin-badge payment-${order.payment_status}`}>{order.payment_status === "approved" ? "Betald · manuellt bekräftad" : order.payment_status === "pending" ? (order.customer_marked_paid_at ? "Kunden uppger betald · inväntar kontroll" : "Inväntar Swish") : "Betalning avvisad"}</span><Show when={order.payment_approved_at}><small>Bekräftad {dateTime(order.payment_approved_at!)} </small></Show><Show when={order.customer_marked_paid_at}><small>Kunden markerade betald {dateTime(order.customer_marked_paid_at!)} </small></Show></div>
                            <label>Orderstatus <select value={order.order_status} onChange={(event) => void changeOrderStatus(order, event.currentTarget.value as MerchOrderRow["order_status"])}><option value="new">Ny</option><option value="processing">Behandlas</option><option value="fulfilled">Levererad</option><option value="cancelled">Avbruten</option></select></label>
                          </div>
                          <Show when={order.payment_status === "pending"}><div class="admin-payment-actions"><button class="button button-blue" onClick={() => void changePayment(order, "approved")}>BEKRÄFTA BETALNING</button><button class="button button-light" onClick={() => void changePayment(order, "rejected")}>AVVISA OCH FRIGÖR LAGER</button></div></Show>
                        </article>}</For>
                      </div>
                    </Show>
                  </Show>
                </section>
              </Show>
            </section>
          </Show>
        </Show>
      </main>
    </>
  );
}
