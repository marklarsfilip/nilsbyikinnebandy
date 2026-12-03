# Nilsby IK Innebandy

Klubbens kommande webbplats, byggd med SolidStart och driftsatt som en Cloudflare Worker (SSR + statiska filer).

## Kom igång

```sh
npm install
npm run dev
```

Skapa en produktionsbuild med `npm run build`. Bygget använder Nitros preset `cloudflare-module` och genererar `.output/server/wrangler.json`, så `npx wrangler deploy` hittar konfigurationen utan egen wrangler-fil.

Cloudflare Workers Builds: build command `npm run build`, deploy command `npx wrangler deploy`.

Förhandsgranska produktionsbygget lokalt med `npx wrangler dev` efter `npm run build`.

## Innehåll

Startsidan hämtar aktuell eller kommande match, serietabellen och Nilsby IK:s topp tre i poängligan från SolidSport. Sidorna `/matcher`, `/tabell` och `/poangliga` visar hela matchflödet, tabellen respektive Nilsby-spelarnas poängstatistik. Merchbutik, varukorg och checkout ligger på `/merch`, `/varukorg` och `/checkout`; administrationen finns på `/admin`.

## Merchbutik och administration

Produkterna, lagret och beställningarna använder Supabase-projektet `etnyjigkzaioyuctvwsu`. Schemat ligger i `supabase/migrations/`; Edge Function `create-merch-order` kontrollerar produktpris och lager på serversidan och reserverar lagret när en beställning skapas. Tabellen `products` har RLS så besökare bara ser aktiva produkter. Beställningar och produktändringar kräver en adminroll.

Adminsidan ligger på `/admin` och använder e-post/lösenord via Supabase Auth. För att ge en person behörighet:

1. Skapa användaren i Supabase Dashboard → Authentication → Users.
2. Lägg till rollen i SQL Editor genom att ersätta e-postadressen här:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'ADMINENS-EMAIL';
   ```

3. Supabase URL och publishable key finns som publika värden i Wrangler-konfigurationen och som standardvärden i klienten. Vid behov kan de ersättas med `VITE_SUPABASE_URL` och `VITE_SUPABASE_PUBLISHABLE_KEY` som Workers Builds-variabler; lokalt ligger overrides i ignorerade `.env`. Wrangler-konfigurationen är repots källa för runtime-variablerna och återställer dem vid deploy.

Checkout skapar en väntande beställning och visar Swish-numret 123 516 13 77 samt orderreferens. Admin måste kontrollera betalningen i föreningens Swish-konto och bekräfta den manuellt på `/admin`. Om betalningen avvisas frigörs den reserverade lagermängden. Automatisk betalningsbekräftelse kräver Swish Handel och bankens API-/certifikatuppgifter samt webhook-konfiguration; numret ensamt räcker inte. Lägg aldrig någon Supabase `service_role`- eller secret-nyckel i webbläsaren, `.env.example` eller Git.

Produktbilder laddas upp i den publika Supabase Storage-bucketen `merch-products` och visas i produktgalleriet på `/merch`. JPEG, PNG, WebP och AVIF stöds, upp till 8 MB per bild. Bara inloggade admins kan ladda upp eller radera bilder.

Lagerantal hanteras per storleksvariant i admin. Vid migreringen fördelas befintligt produktlager jämnt mellan produktens storlekar, med eventuellt restantal på storlekarna i alfabetisk ordning, så att total lagermängd bevaras.

## Nästa steg

1. Lägg in klubbens produkter, priser och lagersaldon via `/admin`.
2. Koppla automatisk Swish-bekräftelse när föreningens Swish Handel-uppgifter och bankens API-/certifikatuppgifter finns.
3. Pusha ändringar till det konfigurerade GitHub-repot när de är redo.
4. Anslut GitHub-repot till Cloudflare Workers och koppla `nilsbyikinnebandy.se` när domänen är redo.

## Git

Det lokala repot är initierat på `main`. Ingen fjärradress är konfigurerad ännu.
