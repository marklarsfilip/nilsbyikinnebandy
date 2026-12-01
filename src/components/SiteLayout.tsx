import { Link } from "@solidjs/meta";
import { A } from "@solidjs/router";
import type { JSX } from "solid-js";
import { useCart } from "../lib/cart";

export function SiteHeader() {
  const cart = useCart();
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
      </nav>
      <A class="cart-nav" href="/varukorg" aria-label={`Varukorg, ${cart.count()} varor`}>
        Varukorg <span>{cart.count()}</span>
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

export function SiteLayout(props: { children: JSX.Element }) {
  return (
    <div class="site-shell">
      <Link rel="preconnect" href="https://fonts.googleapis.com" />
      <Link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
      <Link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800;900&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <SiteHeader />
      {props.children}
      <SiteFooter />
    </div>
  );
}
