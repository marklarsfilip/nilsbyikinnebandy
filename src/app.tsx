import { Router } from "@solidjs/router";
import { MetaProvider } from "@solidjs/meta";
import { FileRoutes } from "@solidjs/start/router";
import { Suspense } from "solid-js";
import { CartProvider } from "./lib/cart";
import "./styles.css";

export default function App() {
  return <CartProvider><MetaProvider><Router root={(props) => <><Suspense>{props.children}</Suspense></>}><FileRoutes /></Router></MetaProvider></CartProvider>;
}
