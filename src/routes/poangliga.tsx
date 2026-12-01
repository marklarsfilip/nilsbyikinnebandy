import { Title, Meta } from "@solidjs/meta";
import { createAsync } from "@solidjs/router";
import { For, Show } from "solid-js";
import { SiteLayout } from "../components/SiteLayout";
import { getNilsbyPlayerStats } from "../lib/solidsport";

export default function ScorersPage() {
  const stats = createAsync(() => getNilsbyPlayerStats());

  return (
    <>
      <Title>Poängliga — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Nilsby IK:s poängliga." />
      <SiteLayout>
        <main class="page-content">
          <section class="page-heading">
            <p class="eyebrow dark-eyebrow">{stats()?.eventName ?? "SPELARSTATISTIK"}</p>
            <h1>POÄNG-<br /><em>LIGAN.</em></h1>
            <p>Nilsby IK · {stats()?.season}</p>
          </section>
          <section class="table-wrap">
            <Show when={stats()} fallback={<p class="empty-state">Poängstatistiken kunde inte hämtas just nu.</p>}>
              {(result) => <Show when={result().players.length > 0} fallback={<p class="empty-state">Ingen poängstatistik finns för Nilsby IK i serien.</p>}>
                <table class="standings-table scorers-table">
                  <thead><tr><th>PL</th><th>SPELARE</th><th>M</th><th>MÅL</th><th>ASS</th><th>P</th></tr></thead>
                  <tbody>
                    <For each={result().players}>{(player, index) => <tr>
                      <td>{index() + 1}</td>
                      <th scope="row"><span class="player-name-cell"><img src={player.image || "/images/nilsby-ik-logo.png"} alt="" />{player.name}</span></th>
                      <td>{player.gamesPlayed}</td><td>{player.goals}</td><td>{player.assists}</td><td><strong>{player.points}</strong></td>
                    </tr>}</For>
                  </tbody>
                </table>
              </Show>}
            </Show>
          </section>
        </main>
      </SiteLayout>
    </>
  );
}
