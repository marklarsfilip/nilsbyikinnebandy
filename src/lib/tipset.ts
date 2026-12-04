export type TipsetPick = "1" | "X" | "2";

export type TipsetMatch = {
  id: string;
  position: number;
  home_team: string;
  away_team: string;
  nilsby_is_home: boolean;
  starts_at: string;
  home_score: number | null;
  away_score: number | null;
  outcome: TipsetPick | null;
};

export type TipsetOverview = {
  id: string;
  name: string;
  price_sek: number;
  prize_share: number;
  min_first_prize_sek: number;
  min_second_prize_sek: number;
  closes_at: string;
  is_open: boolean;
  /** The admin has published the answer key; only then are tie-breaker answers public. */
  results_published: boolean;
  approved_tickets: number;
  pot_sek: number;
  first_prize_sek: number;
  second_prize_sek: number;
  matches: TipsetMatch[];
};

/** A coupon as the public standings return it. The server sends null for picks of unfinished matches and for the tie-breaker until the answer key is published. */
export type TipsetStandingTicket = {
  id: string;
  display_name: string;
  picks: (TipsetPick | null)[];
  tiebreaker_goals: number | null;
  created_at: string;
};

export type TipsetTicketRow = {
  id: string;
  purchase_id: string;
  purchase_code: string;
  ticket_number: number;
  first_name: string;
  last_name: string;
  phone: string;
  picks: TipsetPick[];
  tiebreaker_goals: number;
  price_sek: number;
  payment_status: "pending" | "approved" | "rejected";
  payment_reviewed_at: string | null;
  created_at: string;
};

export type RankedTicket = {
  ticket: TipsetStandingTicket;
  rank: number;
  correct: number;
  /** Distance between the tie-breaker guess and Nilsby's actual total; only set once the answer key is published. */
  tiebreakerDiff: number | null;
};

export const SWISH_NUMBER = "123 516 13 77";
export const PICKS: TipsetPick[] = ["1", "X", "2"];

export const sek = (amount: number) =>
  new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(amount);

export const matchDate = (value: string) =>
  new Intl.DateTimeFormat("sv-SE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm" }).format(new Date(value));

export const nilsbyGoals = (match: TipsetMatch) =>
  match.home_score == null || match.away_score == null ? null : match.nilsby_is_home ? match.home_score : match.away_score;

/**
 * Ranks approved coupons on correct picks among the first `uptoPosition`
 * matches. The tie-breaker only counts once all matches have a result, since
 * Nilsby's goal total is not known before that.
 */
export function rankTickets(tickets: TipsetStandingTicket[], matches: TipsetMatch[], uptoPosition = Infinity): RankedTicket[] {
  const counted = matches.filter((match) => match.position <= uptoPosition);
  const allDecided = matches.length > 0 && matches.every((match) => match.outcome !== null) && uptoPosition >= matches.length;
  const goals = allDecided ? matches.reduce((sum, match) => sum + (nilsbyGoals(match) ?? 0), 0) : null;

  const scored = tickets.map((ticket) => ({
    ticket,
    rank: 0,
    correct: counted.reduce((sum, match) => sum + (match.outcome && ticket.picks[match.position - 1] === match.outcome ? 1 : 0), 0),
    tiebreakerDiff: goals == null || ticket.tiebreaker_goals == null ? null : Math.abs(ticket.tiebreaker_goals - goals),
  }));

  scored.sort((a, b) =>
    b.correct - a.correct
    || (a.tiebreakerDiff ?? 0) - (b.tiebreakerDiff ?? 0)
    || a.ticket.display_name.localeCompare(b.ticket.display_name, "sv"));

  scored.forEach((entry, index) => {
    const previous = scored[index - 1];
    entry.rank = previous && previous.correct === entry.correct && previous.tiebreakerDiff === entry.tiebreakerDiff
      ? previous.rank
      : index + 1;
  });
  return scored;
}
