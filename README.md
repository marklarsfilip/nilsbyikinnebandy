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

Startsidan hämtar aktuell eller kommande match, serietabellen och Nilsby IK:s topp tre i poängligan från SolidSport. Sidorna `/matcher`, `/tabell` och `/poangliga` visar hela matchflödet, tabellen respektive Nilsby-spelarnas poängstatistik. Merch, varukorg och checkout på `/merch`, `/varukorg` och `/checkout` använder tydligt märkta exempelprodukter och ett simulerat Swish-flöde utan betalning.

## Nästa steg

1. Byt exempelprodukter och priser mot klubbens fastställda sortiment.
2. Koppla en riktig Swish-betalningslösning när betalningsuppgifter och beställningsflöde är bestämda.
3. Skapa ett tomt GitHub-repo, lägg till dess URL som `origin` och pusha `main`.
4. Anslut GitHub-repot till Cloudflare Workers och koppla `nilsbyikinnebandy.se` när domänen är redo.

## Git

Det lokala repot är initierat på `main`. Ingen fjärradress är konfigurerad ännu.
