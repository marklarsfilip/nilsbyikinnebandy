# Nilsby IK Innebandy

Klubbens kommande webbplats, byggd med SolidStart och förberedd för Cloudflare Pages SSR.

## Kom igång

```sh
npm install
npm run dev
```

Skapa en produktionsbuild med `npm run build`. Cloudflares SolidStart-guide anger Pages-inställningarna `npm run build` och `dist` som build-katalog.

## Innehåll

Startsidan hämtar aktuell eller kommande match, serietabellen och Nilsby IK:s topp tre i poängligan från SolidSport. Sidorna `/matcher`, `/tabell` och `/poangliga` visar hela matchflödet, tabellen respektive Nilsby-spelarnas poängstatistik. Merch, varukorg och checkout på `/merch`, `/varukorg` och `/checkout` använder tydligt märkta exempelprodukter och ett simulerat Swish-flöde utan betalning.

## Nästa steg

1. Byt exempelprodukter och priser mot klubbens fastställda sortiment.
2. Koppla en riktig Swish-betalningslösning när betalningsuppgifter och beställningsflöde är bestämda.
3. Skapa ett tomt GitHub-repo, lägg till dess URL som `origin` och pusha `main`.
4. Anslut GitHub-repot till Cloudflare Pages och koppla `nilsbyikinnebandy.se` när domänen är redo.

## Git

Det lokala repot är initierat på `main`. Ingen fjärradress är konfigurerad ännu.
