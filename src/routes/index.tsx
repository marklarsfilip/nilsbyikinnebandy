import { Title, Meta, Link } from "@solidjs/meta";
import { For } from "solid-js";

const table = [
  { place: "01", team: "Nilsby IK", played: "0", points: "0", highlight: true },
  { place: "02", team: "Motståndarna", played: "0", points: "0", highlight: false },
  { place: "03", team: "Tabellrivalerna", played: "0", points: "0", highlight: false },
];

const scorers = [
  { rank: "01", name: "Spelare uppdateras snart", goals: "–", assists: "–" },
  { rank: "02", name: "Poängligan fylls på här", goals: "–", assists: "–" },
  { rank: "03", name: "När säsongen drar igång", goals: "–", assists: "–" },
];

export default function Home() {
  return (
    <>
      <Title>Nilsby IK Innebandy — Nästa match</Title>
      <Meta name="description" content="Nästa match, läktarpuls och säsongens siffror. Följ Nilsby IK Innebandy." />
      <Meta property="og:title" content="Nilsby IK Innebandy" />
      <Meta property="og:description" content="Vi ses vid sargen. Nästa match och allt runt omkring." />
      <Link rel="preconnect" href="https://fonts.googleapis.com" />
      <Link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
      <Link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800;900&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div class="site-shell">
        <header class="topbar">
          <a class="brand" href="#top" aria-label="Nilsby IK Innebandy startsida">
            <span class="brand-mark">N<span>I</span>K</span>
            <span class="brand-name">NILSBY IK<small>INNEBANDY</small></span>
          </a>
          <nav aria-label="Huvudmeny">
            <a href="#match">NÄSTA MATCH</a><a href="#sasongen">SÄSONGEN</a><a href="#klubb">OM KLUBBEN</a>
          </nav>
          <a class="ticket-link" href="#match">HÄNG MED <span>↗</span></a>
        </header>

        <main id="top">
          <section class="hero" id="match">
            <div class="hero-texture" aria-hidden="true" />
            <div class="hero-copy">
              <p class="eyebrow"><span class="live-dot" /> SÄSONGEN ÄR PÅ GÅNG</p>
              <h1>VI SES<br />VID <em>SARGEN.</em></h1>
              <p class="hero-sub">Innebandy med hjärta, fart och en hel del vilja.<br />Här hittar du allt inför nästa match.</p>
              <a class="button button-yellow" href="#sasongen">KOLLA LÄGET <span>↓</span></a>
            </div>
            <div class="hero-side-note">NILSBY IK <span>•</span> SÄSONG 25/26</div>
            <div class="hero-stamp" aria-label="Nilsby, innebandy sedan alltid"><span>NILSBY</span><b>IK</b><small>INNEBANDY<br />SEDAN ALLTID</small></div>
            <div class="hero-bottom"><span>LOKAL PASSION. STORA DRÖMMAR.</span><span>59° 37′ N — VÄRMLAND</span></div>
          </section>

          <section class="match-strip" aria-label="Nästa match">
            <div class="match-label"><span class="mini-line" /> NÄSTA MATCH</div>
            <div class="match-teams"><span>NILSBY IK</span><b>VS</b><span class="muted">MOTSTÅNDARE</span></div>
            <div class="match-info"><span>DATUM KOMMER</span><i /> <span>PLATS KOMMER</span></div>
            <a class="match-arrow" href="#klubb" aria-label="Mer om matchen">↗</a>
          </section>

          <section class="season-section section-pad" id="sasongen">
            <div class="section-heading"><div><p class="eyebrow dark-eyebrow">LÄGET I SERIEN</p><h2>SÄSONGEN,<br /><em>SVART PÅ GULT.</em></h2></div><p class="section-intro">Vi håller koll på tabellen och poängligan.<br />Statistiken fylls på när säsongen drar igång.</p></div>
            <div class="stats-grid">
              <article class="data-card table-card">
                <div class="card-head"><h3>TABELLEN</h3><span class="card-tag">SERIELÄGE</span></div>
                <div class="table-head"><span>PL</span><span>LAG</span><span>M</span><span>P</span></div>
                <For each={table}>{(row) => <div class={`table-row ${row.highlight ? "our-team" : ""}`}><span>{row.place}</span><strong>{row.team}</strong><span>{row.played}</span><b>{row.points}</b></div>}</For>
                <p class="data-note">Exempelrader — kopplas till aktuell serie senare.</p>
              </article>
              <article class="data-card scorer-card">
                <div class="card-head"><h3>POÄNGLIGAN</h3><span class="card-tag">TOPP 3</span></div>
                <For each={scorers}>{(player) => <div class="scorer-row"><span class="scorer-rank">{player.rank}</span><strong>{player.name}</strong><span class="scorer-stat">{player.goals}<small>MÅL</small></span><span class="scorer-stat">{player.assists}<small>ASS</small></span></div>}</For>
                <p class="data-note">Lagets poängkungar presenteras här.</p>
              </article>
            </div>
          </section>

          <section class="club-band" id="klubb">
            <div class="club-number">01 <span>/ GEMENSKAP</span></div>
            <div class="club-copy"><p class="eyebrow">MER ÄN 60 MINUTER</p><h2>EN KLUBB.<br /><em>ETT HELT SAMHÄLLE.</em></h2><p>Vi spelar för märket på bröstet och människorna på läktaren. Mer om laget, matcherna och allt runt Nilsby IK kommer snart.</p></div>
            <a class="round-link" href="mailto:info@nilsbyikinnebandy.se" aria-label="Kontakta Nilsby IK">↗</a>
          </section>

          <section class="merch-teaser"><div><p class="eyebrow dark-eyebrow">VISA VILKA VI ÄR</p><h2>GULT PÅ<br /><em>LÄKTAREN.</em></h2></div><p>Håll utkik — klubbens merch kan landa här framöver.</p><span class="merch-icon">N<span>IK</span></span></section>
        </main>

        <footer><a class="brand footer-brand" href="#top"><span class="brand-mark">N<span>I</span>K</span><span class="brand-name">NILSBY IK<small>INNEBANDY</small></span></a><span>LOKAL PASSION. STORA DRÖMMAR.</span><span>© NILSBY IK INNEBANDY</span></footer>
      </div>
    </>
  );
}
