import { Link } from "@solidjs/meta";
import { A } from "@solidjs/router";
import { createEffect, on, Suspense, type JSX } from "solid-js";
import { useCart } from "../lib/cart";

function CartIcon() {
  return (
    <svg class="cart-svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2.5 3.5h2.2l2.6 11a1.2 1.2 0 0 0 1.2.9h8.8a1.2 1.2 0 0 0 1.2-.9l1.9-7.2H5.6" />
      <circle cx="9.5" cy="19.5" r="1.4" />
      <circle cx="17" cy="19.5" r="1.4" />
    </svg>
  );
}

export function SiteHeader() {
  const cart = useCart();
  let cartLink: HTMLAnchorElement | undefined;

  // Restart the bump animation every time something is added to the cart.
  createEffect(on(cart.addedTick, () => {
    if (!cartLink) return;
    cartLink.classList.remove("is-bumping");
    void cartLink.offsetWidth; // force reflow so the animation can replay
    cartLink.classList.add("is-bumping");
  }, { defer: true }));

  return (
    <header class="topbar">
      <A class="brand" href="/" aria-label="Nilsby IK Innebandy startsida">
        <img class="brand-mark" src="/images/nilsby-ik-logo.png" alt="" />
        <span class="brand-name">NILSBY IK<small>INNEBANDY</small></span>
      </A>
      <nav aria-label="Huvudmeny">
        <A href="/matcher" activeClass="is-active">Matcher</A>
        <A href="/tabell" activeClass="is-active">Tabell</A>
        <A href="/poangliga" activeClass="is-active">Poängliga</A>
        <A href="/merch" activeClass="is-active">Merch</A>
        <A href="/tipset" activeClass="is-active">50/50-tipset</A>
      </nav>
      <A
        ref={(el: HTMLAnchorElement) => (cartLink = el)}
        class="cart-nav"
        activeClass="is-active"
        href="/varukorg"
        aria-label={`Varukorg, ${cart.count()} ${cart.count() === 1 ? "vara" : "varor"}`}
        onAnimationEnd={(event) => {
          if (event.animationName === "cart-bump") event.currentTarget.classList.remove("is-bumping");
        }}
      >
        <span class="cart-icon">
          <CartIcon />
          <span class="cart-count" classList={{ "is-empty": cart.count() === 0 }}>{cart.count()}</span>
        </span>
        <span class="cart-label">Varukorg</span>
      </A>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <A class="brand footer-brand" href="/">
        <img class="brand-mark" src="/images/nilsby-ik-logo.png" alt="" />
        <span class="brand-name">NILSBY IK<small>INNEBANDY</small></span>
      </A>
      <nav class="social-links" aria-label="Följ Nilsby IK">
        <a href="https://www.facebook.com/nilsbyik/photos/" target="_blank" rel="noopener noreferrer">Facebook <span>↗</span></a>
        <a href="https://www.instagram.com/nilsbyyik/" target="_blank" rel="noopener noreferrer">Instagram <span>↗</span></a>
      </nav>
      <span>© Nilsby IK Innebandy · ECG Arena, Kil</span>
    </footer>
  );
}

/** App shell: header and footer live outside the route Suspense so they hydrate immediately and persist across navigation. */
export function SiteLayout(props: { children: JSX.Element }) {
  return (
    <div class="site-shell">
      <Link rel="preconnect" href="https://fonts.googleapis.com" />
      <Link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
      <Link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800;900&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <SiteHeader />
      <Suspense>{props.children}</Suspense>
      <SiteFooter />
    </div>
  );
}
