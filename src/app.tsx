import { Router } from "@solidjs/router";
import { MetaProvider } from "@solidjs/meta";
import { FileRoutes } from "@solidjs/start/router";
import { SiteLayout } from "./components/SiteLayout";
import { CartProvider } from "./lib/cart";
import "./styles.css";

export default function App() {
  return (
    <CartProvider>
      <MetaProvider>
        <Router root={(props) => <SiteLayout>{props.children}</SiteLayout>}>
          <FileRoutes />
        </Router>
      </MetaProvider>
    </CartProvider>
  );
}
