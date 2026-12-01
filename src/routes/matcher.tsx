import { Title, Meta } from "@solidjs/meta";
import { createAsync } from "@solidjs/router";
import { For, Show } from "solid-js";
import { SiteLayout } from "../components/SiteLayout";
import { formatGameDate, getGames, sortGames } from "../lib/solidsport";

export default function MatchesPage() {
  const data = createAsync(() => getGames());
  const matches = () => sortGames(data()?.games ?? []);
  const now = Math.floor(Date.now() / 1000);

  return (
    <>
      <Title>Matcher — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Nilsby IK:s spelschema från SolidSport." />
      <SiteLayout>
        <main class="page-content">
          <section class="page-heading">
            <p class="eyebrow">Säsongen 25/26</p>
            <h1>MATCH-<br /><em>SCHEMA.</em></h1>
            <p>Alla Nilsby IK:s matcher – kommande och spelade.</p>
          </section>
          <section class="schedule-list" aria-label="Matcher">
            <Show when={!data()?.unavailable} fallback={<p class="empty-state">Matcherna kunde inte hämtas just nu.</p>}>
              <Show when={matches().length > 0} fallback={<p class="empty-state">Inga matcher finns i det tillgängliga matchflödet.</p>}>
                <For each={matches()}>{(game) => {
                  const live = () => game.is_live || game.is_live_and_started;
                  const upcoming = game.start_at >= now;
                  return (
                    <article class="schedule-row">
                      <div class="schedule-date">{formatGameDate(game.start_at)}</div>
                      <div class="schedule-teams">
                        <strong>{game.home_team?.name ?? "Hemmalag"}</strong>
                        <span>{live() && game.home_score != null && game.away_score != null ? `${game.home_score} – ${game.away_score}` : "–"}</span>
                        <strong>{game.away_team?.name ?? "Bortalag"}</strong>
                      </div>
                      <div class="schedule-meta">
                        <span class={`status-pill ${live() ? "status-live" : ""}`}>{live() ? "LIVE" : upcoming ? "KOMMANDE" : "SPELAD"}</span>
                        <span>{game.location?.name?.trim() || "Plats saknas"}</span>
                        <span>{game.groups?.[0]?.name}</span>
                      </div>
                    </article>
                  );
                }}</For>
              </Show>
            </Show>
          </section>
        </main>
      </SiteLayout>
    </>
  );
}
