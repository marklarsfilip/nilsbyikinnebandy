import { Title, Meta } from "@solidjs/meta";
import { A } from "@solidjs/router";
import { For, Show, createMemo, createSignal, onMount } from "solid-js";
import { supabase } from "../../lib/supabase";
import { matchDate, nilsbyGoals, rankTickets, sek, type TipsetOverview, type TipsetStandingTicket } from "../../lib/tipset";

/** Fixed blurred stand-in for a value the server withholds. It never contains the real value. */
function HiddenValue(props: { placeholder: string; label: string }) {
  return (
    <span class="pick-cell is-hidden" title={props.label}>
      <span class="hidden-value-blur" aria-hidden="true">{props.placeholder}</span>
      <span class="sr-only">{props.label}</span>
    </span>
  );
}

export default function TipsetStandingsPage() {
  const [overview, setOverview] = createSignal<TipsetOverview | null>(null);
  const [tickets, setTickets] = createSignal<TipsetStandingTicket[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [loadError, setLoadError] = createSignal("");
  const [search, setSearch] = createSignal("");
  // null = after the latest match with a result.
  const [upto, setUpto] = createSignal<number | null>(null);

  onMount(async () => {
    if (!supabase) {
      setLoadError("Tipset är inte anslutet ännu.");
      setLoading(false);
      return;
    }
    const [overviewResult, standingsResult] = await Promise.all([
      supabase.rpc("get_tipset_overview"),
      supabase.rpc("get_tipset_standings"),
    ]);
    if (overviewResult.error || standingsResult.error) setLoadError("Ställningen kunde inte hämtas just nu.");
    else {
      setOverview(overviewResult.data as TipsetOverview | null);
      setTickets((standingsResult.data ?? []) as TipsetStandingTicket[]);
    }
    setLoading(false);
  });

  const matches = () => overview()?.matches ?? [];
  const decided = () => matches().filter((match) => match.outcome !== null);
  const latestDecided = () => decided().reduce((max, match) => Math.max(max, match.position), 0);
  const selectedUpto = () => upto() ?? latestDecided();
  const nilsbyTotal = () => decided().reduce((sum, match) => sum + (nilsbyGoals(match) ?? 0), 0);

  const ranked = createMemo(() => rankTickets(tickets(), matches(), selectedUpto()));
  const visible = () => {
    const term = search().trim().toLocaleLowerCase("sv");
    return term ? ranked().filter((entry) => entry.ticket.display_name.toLocaleLowerCase("sv").startsWith(term)) : ranked();
  };

  return (
    <>
      <Title>Ställning 50/50-tipset — Nilsby IK Innebandy</Title>
      <Meta name="description" content="Följ ställningen i Nilsby IK:s 50/50-tips match för match." />
      <main class="page-content tipset-page">
        <section class="page-heading compact-heading">
          <p class="eyebrow dark-eyebrow">50/50-TIPSET</p>
          <h1>STÄLL-<br /><em>NINGEN.</em></h1>
          <p>Verifierade lappar, rättade match för match. Efternamn visas bara som initial.</p>
        </section>

        <Show when={!loading()} fallback={<div class="empty-state-card"><h2>Laddar ställningen.</h2><p>Hämtar matcher och lappar.</p></div>}>
          <Show when={!loadError() && overview()} fallback={<div class="empty-state-card"><h2>Ingen ställning ännu.</h2><p>{loadError() || "Det finns ingen tipsomgång just nu."}</p></div>}>
            {(round) => <>
              <section class="tipset-pot" aria-label="Prispott">
                <div class="pot-card pot-first"><span>1:A PRIS</span><strong>{sek(round().first_prize_sek)}</strong></div>
                <div class="pot-card"><span>2:A PRIS</span><strong>{sek(round().second_prize_sek)}</strong></div>
                <div class="pot-card pot-meta"><span>NILSBYS MÅL HITTILLS</span><strong>{nilsbyTotal()}</strong></div>
                <p class="pot-note">
                  {round().approved_tickets} verifierade lappar. {decided().length} av {matches().length} matcher spelade.
                  <Show when={round().is_open}>{" "}<A class="text-link" href="/tipset">Köp en lapp →</A></Show>
                </p>
              </section>

              <section class="tipset-results" aria-label="Matchresultat">
                <ol>
                  <For each={matches()}>{(match) => (
                    <li classList={{ "is-decided": match.outcome !== null }}>
                      <span class="tipset-result-no">{match.position}</span>
                      <div><strong>{match.home_team} – {match.away_team}</strong><span>{matchDate(match.starts_at)}</span></div>
                      <b>{match.outcome ? `${match.home_score}–${match.away_score}` : "–"}</b>
                      <span class="tipset-outcome">{match.outcome ?? "?"}</span>
                    </li>
                  )}</For>
                </ol>
              </section>

              <section class="tipset-standings">
                <div class="tipset-standings-tools">
                  <label class="tipset-search">Sök tippare<input type="search" placeholder="Förnamn" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></label>
                  <Show when={decided().length > 0}>
                    <div class="order-filters" role="group" aria-label="Visa ställning efter match">
                      <span>Efter match</span>
                      <For each={decided().map((match) => match.position)}>{(position) => (
                        <button type="button" classList={{ "is-selected": selectedUpto() === position }} onClick={() => setUpto(position === latestDecided() ? null : position)}>{position}</button>
                      )}</For>
                    </div>
                  </Show>
                </div>

                <Show when={tickets().length > 0} fallback={<p class="empty-state">Inga verifierade lappar än. De dyker upp här när betalningen stämts av.</p>}>
                  <div class="table-wrap tipset-table-wrap">
                    <table class="standings-table tipset-table">
                      <thead>
                        <tr>
                          <th scope="col">#</th>
                          <th scope="col">Tippare</th>
                          <For each={matches()}>{(match) => <th scope="col" class="pick-col" title={`${match.home_team} – ${match.away_team}`}>{match.position}</th>}</For>
                          <th scope="col" title="Antal rätt">Rätt</th>
                          <th scope="col" title="Utslagsfråga: Nilsbys mål totalt">Mål</th>
                        </tr>
                      </thead>
                      <tbody>
                        <For each={visible()} fallback={<tr><td colspan={matches().length + 4}>Ingen tippare matchar sökningen.</td></tr>}>{(entry) => (
                          <tr>
                            <td>{entry.rank}</td>
                            <th scope="row">{entry.ticket.display_name}</th>
                            <For each={matches()}>{(match) => {
                              const pick = entry.ticket.picks[match.position - 1];
                              const counted = () => match.outcome !== null && match.position <= selectedUpto();
                              return <td class="pick-col"><Show when={pick} fallback={<HiddenValue placeholder="X" label="Tipset visas när matchen är spelad" />}>
                                <span class="pick-cell" classList={{ "is-right": counted() && pick === match.outcome, "is-wrong": counted() && pick !== match.outcome }}>{pick}</span>
                              </Show></td>;
                            }}</For>
                            <td><b>{entry.correct}</b></td>
                            <td><Show when={entry.ticket.tiebreaker_goals != null} fallback={<HiddenValue placeholder="00" label="Svaret visas när facit är publicerat" />}>{entry.ticket.tiebreaker_goals}<Show when={entry.tiebreakerDiff !== null}><small> (±{entry.tiebreakerDiff})</small></Show></Show></td>
                          </tr>
                        )}</For>
                      </tbody>
                    </table>
                  </div>
                  <p class="data-note tipset-footnote">Andras tips visas först när matchen är spelad, och svaren på utslagsfrågan när facit är publicerat. Vid lika antal rätt avgör utslagsfrågan: närmast Nilsbys totala antal mål efter sista matchen vinner.</p>
                </Show>
              </section>
            </>}
          </Show>
        </Show>
      </main>
    </>
  );
}
