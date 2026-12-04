import { A } from "@solidjs/router";
import { For, Show, createSignal, onMount } from "solid-js";
import { TipsetPot } from "./TipsetPot";
import { supabase } from "../lib/supabase";
import { matchDate, rankTickets, sek, type RankedTicket, type TipsetOverview, type TipsetStandingTicket } from "../lib/tipset";

/** Start page block for the 50/50 pool: prize pot, top of the standings and links. Hidden if no round is running. */
export function TipsetTeaser() {
  const [overview, setOverview] = createSignal<TipsetOverview | null>(null);
  const [leaders, setLeaders] = createSignal<RankedTicket[]>([]);

  onMount(async () => {
    if (!supabase) return;
    const [overviewResult, standingsResult] = await Promise.all([
      supabase.rpc("get_tipset_overview"),
      supabase.rpc("get_tipset_standings"),
    ]);
    if (overviewResult.error || !overviewResult.data) return;
    const round = overviewResult.data as TipsetOverview;
    setOverview(round);
    if (!standingsResult.error) setLeaders(rankTickets((standingsResult.data ?? []) as TipsetStandingTicket[], round.matches).slice(0, 5));
  });

  const played = () => overview()?.matches.filter((match) => match.outcome !== null).length ?? 0;

  return (
    <Show when={overview()}>
      {(round) => (
        <section class="tipset-teaser section-pad" id="tipset">
          <div class="section-heading">
            <div><p class="eyebrow">50/50-tipset</p><h2>Ställningen<br /><em>i tipset.</em></h2></div>
            <p class="section-intro">
              {round().is_open
                ? `Sista chansen att tippa ${matchDate(round().closes_at)}. ${sek(round().price_sek)} per lapp.`
                : `${played()} av ${round().matches.length} matcher spelade. ${round().approved_tickets} lappar är med.`}
            </p>
          </div>
          <div class="tipset-teaser-grid">
            <div class="tipset-teaser-pot-wrap">
              <TipsetPot firstPrizeSek={round().first_prize_sek} secondPrizeSek={round().second_prize_sek} approvedTickets={round().approved_tickets} />
              <div class="tipset-teaser-actions">
                <A class="button button-blue" href="/tipset/stallning">Se hela ställningen <span>→</span></A>
                <Show when={round().is_open}><A class="button button-ghost" href="/tipset">Fyll i en lapp <span>→</span></A></Show>
              </div>
            </div>
            <article class="data-card">
              <div class="card-head"><h3>{played() > 0 ? "Topplistan" : "Med i tipset"}</h3></div>
              <Show when={leaders().length > 0} fallback={<p class="data-note">{round().is_open ? "Lapparna syns här när betalningen är verifierad. Var först in!" : "Inga verifierade lappar ännu."}</p>}>
                <div class="table-head" aria-hidden="true"><span>#</span><span>TIPPARE</span><span /><span>RÄTT</span></div>
                <For each={leaders()}>{(entry) => (
                  <div class="table-row"><span>{played() > 0 ? entry.rank : "–"}</span><strong>{entry.ticket.display_name}</strong><span /><b>{played() > 0 ? entry.correct : "–"}</b></div>
                )}</For>
              </Show>
              <div class="card-foot"><A class="text-link" href="/tipset/stallning">Sök tippare och se alla rader →</A></div>
            </article>
          </div>
        </section>
      )}
    </Show>
  );
}
