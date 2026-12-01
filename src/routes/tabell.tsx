import { Title, Meta } from "@solidjs/meta";
import { createAsync } from "@solidjs/router";
import { For, Show } from "solid-js";
import { TeamLogo } from "../components/Avatars";
import { getStandings } from "../lib/solidsport";

export default function StandingsPage() {
  const standings = createAsync(() => getStandings());

  return (
    <>
      <Title>Tabell — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Aktuell serietabell för Nilsby IK." />
        <main class="page-content">
          <section class="page-heading">
            <p class="eyebrow dark-eyebrow">HERRAR DIVISION 5 VÄSTRA</p>
            <h1>SERIE-<br /><em>STÄLLNING.</em></h1>
            <p>Aktuell serietabell, uppdateras efter varje omgång.</p>
          </section>
          <section class="table-wrap">
            <Show when={standings()} fallback={<p class="empty-state">Tabellen kunde inte hämtas just nu.</p>}>
              <table class="standings-table">
                <thead><tr><th>PL</th><th>LAG</th><th>M</th><th>V</th><th>O</th><th>F</th><th>MÅL</th><th>+/-</th><th>P</th></tr></thead>
                <tbody>
                  <For each={standings() ?? []}>{(row) =>
                    <tr class={row.subdomain === "nilsbyik" ? "our-team" : ""}>
                      <td>{row.position}</td><th scope="row"><span class="name-cell"><TeamLogo src={row.logo} /><span class="name">{row.name}</span></span></th><td>{row.played}</td><td>{row.wins ?? "–"}</td><td>{row.draws ?? "–"}</td><td>{row.losses ?? "–"}</td><td>{row.goalsVsGoalsAgainst ?? "–"}</td><td>{row.goalsDifference ?? "–"}</td><td><strong>{row.points}</strong></td>
                    </tr>
                  }</For>
                </tbody>
              </table>
            </Show>
          </section>
        </main>
    </>
  );
}
