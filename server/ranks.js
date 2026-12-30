// The world ranking: how many global Fights each country has won, today and since the start [owner, Dec 30, 2026]. The arena's own server writes it (arena.js), so a phone can't send in a win.
// Only a win with a real player still on the winning team counts, for that team's country. Custom rooms and quick fights never do. Nothing here says who played.
import { day } from './tally.js';
export class Ranks {
  constructor(sql) { this.sql = sql; sql.exec('CREATE TABLE IF NOT EXISTS wins (day TEXT, flag TEXT, n INTEGER, at INTEGER, PRIMARY KEY (day, flag)) WITHOUT ROWID'); }
  /* at: when the country got there. With the same number of wins, whoever got there first stands higher. */
  won(flag, now = Date.now()) { if (!/^[a-z]{2}$/.test(flag || '')) return; for (const d of [day(now), 'all']) this.sql.exec('INSERT INTO wins VALUES (?, ?, 1, ?) ON CONFLICT (day, flag) DO UPDATE SET n = n + 1, at = excluded.at', d, flag, now); this.sql.exec("DELETE FROM wins WHERE day <> 'all' AND day < ?", day(now - 40 * 864e5)); }
  list(d) { return [...this.sql.exec('SELECT flag, n FROM wins WHERE day = ? ORDER BY n DESC, at, flag', d)].map(r => [r.flag, r.n]); }
  /* left: seconds until the new day begins, at midnight UTC, the same moment for the whole world. */
  top(now = Date.now()) { return { today: this.list(day(now)), all: this.list('all'), left: Math.ceil((864e5 - now % 864e5) / 1000) }; }
}
