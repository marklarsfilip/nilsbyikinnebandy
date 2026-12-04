import { For, Show, createMemo, createSignal, onMount } from "solid-js";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { matchDate, sek, type TipsetMatch, type TipsetTicketRow } from "../lib/tipset";

type StatusFilter = "pending" | "approved" | "rejected" | "all";
type Purchase = { code: string; createdAt: string; tickets: TipsetTicketRow[] };

const dateTime = (value: string) => new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const formatPhone = (phone: string) => phone.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, "$1-$2 $3 $4");
const statusLabel = { pending: "Inväntar Swish", approved: "Verifierad", rejected: "Avvisad" } as const;

export function TipsetAdmin(props: { session: Session }) {
  const [tickets, setTickets] = createSignal<TipsetTicketRow[]>([]);
  const [matches, setMatches] = createSignal<TipsetMatch[]>([]);
  const [round, setRound] = createSignal<{ id: string; results_published_at: string | null } | null>(null);
  const [scores, setScores] = createSignal<Record<string, { home: string; away: string }>>({});
  const [filter, setFilter] = createSignal<StatusFilter>("pending");
  const [search, setSearch] = createSignal("");
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");

  const load = async () => {
    if (!supabase) return;
    setLoading(true);
    setError("");
    const [ticketResult, matchResult, roundResult] = await Promise.all([
      supabase
        .from("tipset_tickets")
        .select("id,purchase_id,purchase_code,ticket_number,first_name,last_name,phone,picks,tiebreaker_goals,price_sek,payment_status,payment_reviewed_at,created_at")
        .order("created_at", { ascending: false })
        .returns<TipsetTicketRow[]>(),
      supabase
        .from("tipset_matches")
        .select("id,position,home_team,away_team,nilsby_is_home,starts_at,home_score,away_score,outcome")
        .order("position", { ascending: true })
        .returns<TipsetMatch[]>(),
      supabase
        .from("tipset_rounds")
        .select("id,results_published_at")
        .eq("active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (ticketResult.error || matchResult.error || roundResult.error) setError("Tipsdata kunde inte hämtas.");
    else {
      setTickets(ticketResult.data ?? []);
      setRound(roundResult.data as { id: string; results_published_at: string | null } | null);
      setMatches(matchResult.data ?? []);
      setScores(Object.fromEntries((matchResult.data ?? []).map((match) => [match.id, { home: match.home_score?.toString() ?? "", away: match.away_score?.toString() ?? "" }])));
    }
    setLoading(false);
  };

  onMount(load);

  const totals = createMemo(() => {
    const sum = (status: TipsetTicketRow["payment_status"]) => {
      const rows = tickets().filter((ticket) => ticket.payment_status === status);
      return { count: rows.length, amount: rows.reduce((total, ticket) => total + ticket.price_sek, 0) };
    };
    return { pending: sum("pending"), approved: sum("approved"), rejected: sum("rejected") };
  });

  const purchases = createMemo<Purchase[]>(() => {
    const term = search().trim().toLowerCase();
    const digits = term.replace(/[^0-9]/g, "");
    const rows = tickets().filter((ticket) =>
      (filter() === "all" || ticket.payment_status === filter())
      && (!term
        || ticket.purchase_code.toLowerCase().includes(term)
        || `${ticket.first_name} ${ticket.last_name}`.toLowerCase().includes(term)
        || (digits.length >= 3 && ticket.phone.includes(digits))));
    const groups = new Map<string, Purchase>();
    for (const ticket of rows) {
      const group = groups.get(ticket.purchase_code) ?? { code: ticket.purchase_code, createdAt: ticket.created_at, tickets: [] };
      group.tickets.push(ticket);
      groups.set(ticket.purchase_code, group);
    }
    return [...groups.values()].map((group) => ({ ...group, tickets: group.tickets.sort((a, b) => a.ticket_number - b.ticket_number) }));
  });

  const setStatus = async (rows: TipsetTicketRow[], status: TipsetTicketRow["payment_status"]) => {
    if (!supabase || rows.length === 0) return;
    const amount = rows.reduce((total, ticket) => total + ticket.price_sek, 0);
    if (status === "approved" && !window.confirm(`Har ${sek(amount)} för ${rows.length === 1 ? "lappen" : `${rows.length} lappar`} kontrollerats på föreningens Swish-konto?`)) return;
    if (status === "rejected" && !window.confirm(`Avvisa ${rows.length === 1 ? "lappen" : `${rows.length} lappar`}? De visas inte i ställningen.`)) return;
    const reviewed = status === "pending"
      ? { payment_status: status, payment_reviewed_at: null, payment_reviewed_by: null }
      : { payment_status: status, payment_reviewed_at: new Date().toISOString(), payment_reviewed_by: props.session.user.id };
    const { error: updateError } = await supabase.from("tipset_tickets").update(reviewed).in("id", rows.map((ticket) => ticket.id));
    if (updateError) setError("Betalstatusen kunde inte ändras.");
    else {
      setNotice(`${rows.length === 1 ? "Lappen" : `${rows.length} lappar`} har markerats som ${statusLabel[status].toLowerCase()}.`);
      await load();
    }
  };

  const saveScore = async (match: TipsetMatch, clear = false) => {
    if (!supabase) return;
    const value = scores()[match.id] ?? { home: "", away: "" };
    const home = clear ? null : Number(value.home);
    const away = clear ? null : Number(value.away);
    if (!clear && (value.home.trim() === "" || value.away.trim() === "" || !Number.isInteger(home) || !Number.isInteger(away) || home! < 0 || away! < 0)) {
      setError("Ange båda lagens mål som heltal.");
      return;
    }
    const { error: updateError } = await supabase.from("tipset_matches").update({ home_score: home, away_score: away, updated_at: new Date().toISOString() }).eq("id", match.id);
    if (updateError) setError("Resultatet kunde inte sparas.");
    else {
      setError("");
      setNotice(clear ? `Resultatet för match ${match.position} är borttaget.` : `Resultatet ${home}–${away} är sparat för match ${match.position}.`);
      await load();
    }
  };

  const allDecided = () => matches().length > 0 && matches().every((match) => match.outcome !== null);

  const setPublished = async (publish: boolean) => {
    const current = round();
    if (!supabase || !current) return;
    if (publish && !window.confirm("Publicera facit? Allas svar på utslagsfrågan blir synliga i den publika ställningen.")) return;
    const { error: updateError } = await supabase.from("tipset_rounds").update({ results_published_at: publish ? new Date().toISOString() : null }).eq("id", current.id);
    if (updateError) setError("Facit kunde inte " + (publish ? "publiceras." : "avpubliceras."));
    else {
      setError("");
      setNotice(publish ? "Facit är publicerat. Utslagssvaren syns nu i ställningen." : "Facit är avpublicerat. Utslagssvaren är dolda igen.");
      await load();
    }
  };

  return (
    <div class="tipset-admin">
      <Show when={notice()}><p class="admin-notice" role="status">{notice()}</p></Show>
      <Show when={error()}><p class="admin-error" role="alert">{error()}</p></Show>

      <section class="admin-orders-panel">
        <div class="admin-list-heading">
          <div><p class="eyebrow dark-eyebrow">50/50-TIPSET · SWISH</p><h2>TIPSLAPPAR <span>{tickets().length}</span></h2></div>
          <button class="button button-light" onClick={load}>UPPDATERA</button>
        </div>
        <div class="tipset-admin-totals">
          <div><span>Inväntar Swish</span><strong>{totals().pending.count} st · {sek(totals().pending.amount)}</strong></div>
          <div><span>Verifierade</span><strong>{totals().approved.count} st · {sek(totals().approved.amount)}</strong></div>
          <div><span>Avvisade</span><strong>{totals().rejected.count} st</strong></div>
        </div>
        <div class="tipset-admin-tools">
          <div class="order-filters" aria-label="Filtrera betalstatus">
            <For each={[["pending", "Inväntar Swish"], ["approved", "Verifierade"], ["rejected", "Avvisade"], ["all", "Alla"]] as [StatusFilter, string][]}>{([value, label]) => (
              <button classList={{ "is-selected": filter() === value }} onClick={() => setFilter(value)}>{label}</button>
            )}</For>
          </div>
          <label class="tipset-search">Sök kod, namn eller nummer<input type="search" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></label>
        </div>
        <p class="payment-review-note">Jämför kod, belopp och avsändarnummer mot föreningens Swish-konto innan lapparna verifieras. Ett köp kan innehålla flera lappar som swishats i en betalning.</p>

        <Show when={!loading()} fallback={<p class="admin-empty">Hämtar tipslappar…</p>}>
          <Show when={purchases().length > 0} fallback={<p class="admin-empty">Inga lappar i den här vyn.</p>}>
            <div class="admin-order-list">
              <For each={purchases()}>{(purchase) => {
                const amount = () => purchase.tickets.reduce((total, ticket) => total + ticket.price_sek, 0);
                const pending = () => purchase.tickets.filter((ticket) => ticket.payment_status === "pending");
                return (
                  <article class="admin-order-card">
                    <header class="admin-order-head">
                      <div><p class="eyebrow dark-eyebrow">SWISHMEDDELANDE · {purchase.code}</p><h3>{purchase.tickets.length} {purchase.tickets.length === 1 ? "lapp" : "lappar"}</h3><p>{dateTime(purchase.createdAt)}</p></div>
                      <strong>{sek(amount())}</strong>
                    </header>
                    <ul class="tipset-admin-tickets">
                      <For each={purchase.tickets}>{(ticket) => (
                        <li>
                          <div class="tipset-admin-ticket-main">
                            <strong>#{ticket.ticket_number} {ticket.first_name} {ticket.last_name}</strong>
                            <a href={`tel:${ticket.phone}`}>{formatPhone(ticket.phone)}</a>
                            <span class="tipset-admin-picks" title="Tips per match">{ticket.picks.join(" ")}</span>
                            <span>Mål: {ticket.tiebreaker_goals}</span>
                          </div>
                          <div class="tipset-admin-ticket-actions">
                            <span class={`admin-badge payment-${ticket.payment_status}`}>{statusLabel[ticket.payment_status]}</span>
                            <Show when={ticket.payment_status === "pending"} fallback={<button onClick={() => void setStatus([ticket], "pending")}>Återställ</button>}>
                              <button onClick={() => void setStatus([ticket], "approved")}>Verifiera</button>
                              <button class="is-danger" onClick={() => void setStatus([ticket], "rejected")}>Avvisa</button>
                            </Show>
                          </div>
                        </li>
                      )}</For>
                    </ul>
                    <Show when={pending().length > 1}>
                      <div class="admin-payment-actions">
                        <button class="button button-blue" onClick={() => void setStatus(pending(), "approved")}>VERIFIERA ALLA {pending().length} · {sek(pending().reduce((total, ticket) => total + ticket.price_sek, 0))}</button>
                        <button class="button button-light" onClick={() => void setStatus(pending(), "rejected")}>AVVISA ALLA</button>
                      </div>
                    </Show>
                  </article>
                );
              }}</For>
            </div>
          </Show>
        </Show>
      </section>

      <section class="admin-orders-panel tipset-admin-results">
        <div class="admin-list-heading"><div><p class="eyebrow dark-eyebrow">RÄTTNING</p><h2>RESULTAT</h2></div></div>
        <p class="admin-empty">Fyll i slutresultatet när en match är spelad. Ställningen räknas om direkt.</p>
        <ol class="tipset-admin-matches">
          <For each={matches()}>{(match) => (
            <li>
              <div><strong>{match.position}. {match.home_team} – {match.away_team}</strong><span>{matchDate(match.starts_at)}{match.outcome ? ` · Rätt tecken: ${match.outcome}` : ""}</span></div>
              <form class="tipset-score-form" onSubmit={(event) => { event.preventDefault(); void saveScore(match); }}>
                <input type="number" min="0" step="1" aria-label={`Mål ${match.home_team}`} value={scores()[match.id]?.home ?? ""} onInput={(e) => setScores({ ...scores(), [match.id]: { ...(scores()[match.id] ?? { home: "", away: "" }), home: e.currentTarget.value } })} />
                <span>–</span>
                <input type="number" min="0" step="1" aria-label={`Mål ${match.away_team}`} value={scores()[match.id]?.away ?? ""} onInput={(e) => setScores({ ...scores(), [match.id]: { ...(scores()[match.id] ?? { home: "", away: "" }), away: e.currentTarget.value } })} />
                <button class="button button-blue" type="submit">SPARA</button>
                <Show when={match.outcome}><button class="button button-light" type="button" onClick={() => void saveScore(match, true)}>RENSA</button></Show>
              </form>
            </li>
          )}</For>
        </ol>
        <div class="tipset-publish">
          <p>
            <Show when={round()?.results_published_at} fallback={allDecided()
              ? "Alla resultat är ifyllda. Publicera facit för att visa allas svar på utslagsfrågan."
              : "Utslagssvaren är dolda publikt tills alla resultat är ifyllda och facit är publicerat."}>
              {(published) => <>Facit publicerades {dateTime(published())}. Utslagssvaren är synliga.</>}
            </Show>
          </p>
          <Show when={round()?.results_published_at} fallback={<button class="button button-blue" disabled={!allDecided()} onClick={() => void setPublished(true)}>PUBLICERA FACIT</button>}>
            <button class="button button-light" onClick={() => void setPublished(false)}>AVPUBLICERA</button>
          </Show>
        </div>
      </section>
    </div>
  );
}
