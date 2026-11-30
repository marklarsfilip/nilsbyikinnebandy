# Nilsby IK Innebandy

Klubbens kommande webbplats, byggd med SolidStart och förberedd för Cloudflare Pages SSR.

## Kom igång

```sh
npm install
npm run dev
```

Skapa en produktionsbuild med `npm run build`. Cloudflares SolidStart-guide anger Pages-inställningarna `npm run build` och `dist` som build-katalog.

## Innehåll

Startsidan innehåller sektioner för nästa match, tabell, poängliga, klubben och framtida merch. Match- och statistikvärden är avsiktliga exempel/platshållare i väntan på verifierade laguppgifter och en datakälla.

## Nästa steg

1. Lägg in aktuell matchkalender, serie och spelarstatistik.
2. Byt platshållare mot data från förbundets/seriens API när vi valt källa.
3. Koppla merch-butik och betalning när sortiment och flöde är bestämda.
4. Skapa ett tomt GitHub-repo, lägg till dess URL som `origin` och pusha `main`.
5. Anslut GitHub-repot till Cloudflare Pages och koppla `nilsbyikinnebandy.se` när domänen är redo.

## Git

Det lokala repot är initierat på `main`. Ingen fjärradress är konfigurerad ännu.
