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

## 50/50-tipset

`/tipset` säljer tipslappar för Nilsby IK:s matcher efter nyår och `/tipset/stallning` visar verifierade lappar rättade match för match, med sök på förnamn. Schemat ligger i `supabase/migrations/20261204120000_tipset_5050.sql`, som också lägger in vårens omgång (100 kr per lapp efter `20261204150000_tipset_price_100.sql`, sju matcher, stänger kl. 12:00 samma dag som första matchen efter `20261204160000_tipset_close_at_noon.sql`). Startsidan har ett block med prispotten och topplistan som länkar till ställningen.

- Besökaren fyller i en eller flera lappar med förnamn, efternamn, mobilnummer, 1/X/2 per match och utslagsfrågan (Nilsbys totala antal mål). RPC:n `submit_tipset_tickets` validerar och sparar lapparna som väntande och returnerar en köpkod som skrivs som Swish-meddelande till 123 516 13 77.
- Under `/admin` → 50/50-tipset stäms köpen av mot Swish-kontot (kod, belopp, nummer) och verifieras eller avvisas, per lapp eller för hela köpet. Där fylls också matchresultaten i.
- Bara verifierade lappar syns publikt, via `get_tipset_standings`, med förnamn och efternamnsinitial. Telefonnummer lämnar aldrig adminvyn.
- Potten är 50 % av verifierade insatser men minst 2 000 kr till ettan och 500 kr till tvåan; när halva insatserna överstiger 2 500 kr växer båda priserna i samma proportion. Pris, andel och garantibelopp ändras i tabellen `tipset_rounds`.
- Vid lika antal rätt avgör närmast gissning på Nilsbys totala mål. Är även den lika delar tipparna placering.
- Andras tips skyddas på serversidan (`20261204170000_tipset_hide_open_picks.sql`): `get_tipset_standings` returnerar null för tips i matcher utan resultat och för utslagssvaret tills alla resultat finns och en admin har publicerat facit (`tipset_rounds.results_published_at`, knappen "Publicera facit" i admin). Ställningen visar en fast suddad platshållare med skärmläsartext i stället.

## Nästa steg

1. Lägg in klubbens produkter, priser och lagersaldon via `/admin`.
2. Koppla automatisk Swish-bekräftelse när föreningens Swish Handel-uppgifter och bankens API-/certifikatuppgifter finns.
3. Pusha ändringar till det konfigurerade GitHub-repot när de är redo.
4. Anslut GitHub-repot till Cloudflare Workers och koppla `nilsbyikinnebandy.se` när domänen är redo.

## Git

Det lokala repot är initierat på `main`. Ingen fjärradress är konfigurerad ännu.
