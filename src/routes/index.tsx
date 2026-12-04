import { Title, Meta } from "@solidjs/meta";
import { createAsync } from "@solidjs/router";
import { For, Show } from "solid-js";
import { PlayerAvatar, TeamLogo } from "../components/Avatars";
import { TipsetTeaser } from "../components/TipsetTeaser";
import { formatGameDate, getGames, getNilsbyPlayerStats, getStandings, sortGames } from "../lib/solidsport";

export default function Home() {
  const gamesResult = createAsync(() => getGames());
  const standings = createAsync(() => getStandings());
  const playerStats = createAsync(() => getNilsbyPlayerStats());
  const featuredGame = () => {
    const games = gamesResult()?.games ?? [];
    const now = Math.floor(Date.now() / 1000);
    return games.find((game) => game.is_live || game.is_live_and_started)
      ?? sortGames(games.filter((game) => game.start_at >= now))[0];
  };
  const isPoster = () => featuredGame()?.slug === "yljeksr4";
  const heroPhoto = () => isPoster() ? "/images/facebook-ifk-amal-poster.jpg" : "/images/facebook-nilsby-team.jpg";

  return (
    <>
      <Title>Nilsby IK Innebandy — Nästa match</Title>
      <Meta name="description" content="Följ Nilsby IK Innebandy i Kil. Se nästa match och aktuell serietabell." />
      <Meta property="og:title" content="Nilsby IK Innebandy" />
      <Meta property="og:description" content="Nästa match och aktuell serietabell för Nilsby IK Innebandy." />
        <main id="top">
          <section class="hero" id="match">
            <div class="hero-copy">
              <Show when={featuredGame()} fallback={<>
                <p class="eyebrow">Spelprogram</p>
                <h1 class="hero-match-title">{gamesResult()?.unavailable ? <><span>Matchdata</span><em>inte tillgänglig</em></> : <><span>Ingen kommande</span><em>match just nu</em></>}</h1>
                <p class="hero-sub">{gamesResult()?.unavailable ? "Matchinformation kunde inte hämtas just nu." : "Det finns ingen kommande match i spelschemat just nu."}</p>
                <div class="hero-actions"><a class="button button-blue" href="/matcher">Se alla matcher <span>→</span></a></div>
              </>}>
                {(game) => {
                  const live = () => game().is_live || game().is_live_and_started;
                  return <>
                    <p class="eyebrow"><span class={`live-dot ${live() ? "is-live" : ""}`} /> {live() ? "Pågående match" : "Nästa match"}</p>
                    <h1 class="hero-match-title"><span>{game().home_team?.name ?? "Nilsby IK"}</span><em>{live() && game().home_score != null && game().away_score != null ? `${game().home_score} – ${game().away_score}` : "vs"}</em><span>{game().away_team?.name ?? ""}</span></h1>
                    <p class="hero-sub"><strong>{formatGameDate(game().start_at)}</strong>{game().location?.name?.trim() || "Plats saknas i spelschemat"}</p>
                    <div class="hero-actions">
                      <a class="button button-blue" href="/matcher">Alla matcher <span>→</span></a>
                      <a class="button button-ghost" href="#sasongen">Serietabellen <span>↓</span></a>
                    </div>
                  </>;
                }}
              </Show>
            </div>
            <figure class={`hero-media ${isPoster() ? "is-poster" : ""}`}>
              <img src={heroPhoto()} alt={isPoster() ? "Matchaffisch för Nilsby IK mot IFK Åmål" : "Nilsby IK:s lag"} />
            </figure>
          </section>

          <section class="season-section section-pad" id="sasongen">
            <div class="section-heading">
              <div><p class="eyebrow">Herrar division 5 västra</p><h2>Läget i<br /><em>serien.</em></h2></div>
              <p class="section-intro">Tabell och poängliga uppdateras automatiskt efter varje omgång.</p>
            </div>
            <div class="stats-grid">
              <article class="data-card table-card">
                <div class="card-head"><h3>Tabellen</h3></div>
                <Show when={standings()} fallback={<p class="data-note">Tabellen kunde inte hämtas just nu.</p>}>
                  <div class="table-head" aria-hidden="true"><span>#</span><span>LAG</span><span>M</span><span>P</span></div>
                  <For each={standings() ?? []}>{(row) => <div class={`table-row ${row.subdomain === "nilsbyik" ? "our-team" : ""}`}><span>{row.position}</span><strong class="name-cell"><TeamLogo src={row.logo} /><span class="name">{row.name}</span></strong><span>{row.played}</span><b>{row.points}</b></div>}</For>
                </Show>
                <div class="card-foot"><a class="text-link" href="/tabell">Hela tabellen →</a></div>
              </article>
              <article class="data-card scorer-card">
                <div class="card-head"><h3>Poängligan</h3></div>
                <Show when={playerStats()} fallback={<p class="data-note">Poängstatistiken kunde inte hämtas just nu.</p>}>
                  {(stats) => <Show when={stats().players.length > 0} fallback={<p class="data-note">Ingen poängstatistik finns för Nilsby IK i serien.</p>}>
                    <div class="scorer-head" aria-hidden="true"><span>#</span><span>SPELARE</span><span>MÅL</span><span>ASS</span><span>P</span></div>
                    <For each={stats().players.slice(0, 5)}>{(player, index) =>
                      <div class="scorer-row">
                        <span class="scorer-rank">{index() + 1}</span>
                        <strong class="name-cell"><PlayerAvatar name={player.name} src={player.image} /><span class="name">{player.name}</span></strong>
                        <span class="scorer-stat">{player.goals}</span>
                        <span class="scorer-stat">{player.assists}</span>
                        <b class="scorer-points">{player.points}</b>
                      </div>
                    }</For>
                  </Show>}
                </Show>
                <div class="card-foot"><a class="text-link" href="/poangliga">Hela poängligan →</a></div>
              </article>
            </div>
          </section>

          <TipsetTeaser />

          <section class="club-band" id="klubb">
            <div class="club-copy"><p class="eyebrow">Föreningens värdeord</p><h2>Stolthet<br /><em>och passion.</em></h2><p>Innebandy med hemmaplan i ECG Arena, Kil. Kom och heja!</p></div>
            <a class="button button-blue" href="https://www.instagram.com/nilsbyyik/" target="_blank" rel="noopener noreferrer">Följ oss på Instagram <span>↗</span></a>
          </section>
        </main>

    </>
  );
}
