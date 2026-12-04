// Generates fictional demo data for ticket-tracker's ledger.json. Deterministic (seeded) so reruns match.
import { writeFileSync } from "node:fs";
let s = 20261204;
const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = a => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const id = () => Math.floor(rnd() * 0xffffffffff).toString(16).padStart(10, "0");
const d = (y, m, day) => `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

// fictional events: [name, eventDate, cost per ticket €, typical resale multiplier]
const EVENTS = [
  ["Northern Lights World Tour - Prague", d(2026, 10, 3), 59, 1.6],
  ["Prague Lions vs Brno Falcons - Cup Final", d(2026, 10, 11), 35, 1.4],
  ["Velvet Static - Live in Vienna", d(2026, 10, 24), 72, 1.25],
  ["Ice Hockey Derby - Lions vs Eagles", d(2026, 11, 7), 28, 1.5],
  ["Midnight Orchestra - Arena Show", d(2026, 11, 14), 89, 1.3],
  ["Euro Qualifier - Czechia vs Northland", d(2026, 11, 19), 40, 1.8],
  ["Neon Harbour Festival - Weekend Pass", d(2026, 11, 28), 120, 1.15],
  ["Comedy Night - Big Laughs Tour", d(2026, 12, 5), 25, 1.2],
  ["Winter Classic - Lions vs Wolves", d(2026, 12, 12), 33, 1.45],
  ["Glasshouse - Farewell Tour", d(2026, 12, 19), 95, 1.7],
  ["New Year Gala - National Theatre", d(2026, 12, 31), 65, 1.1],
  ["Basketball Showcase - Prague Stars", d(2027, 1, 16), 22, 1.3],
  ["Aurora Skies - Stadium Tour", d(2027, 3, 6), 79, 1.5],
  ["Spring Derby - Falcons vs Lions", d(2027, 4, 10), 30, 1.4],
  ["Red Canyon - Open Air", d(2027, 6, 19), 69, 1.35],
  ["Summer Sound Festival - 3 Day Pass", d(2027, 7, 23), 150, 1.2],
];
const SECTORS = ["A1", "A4", "B2", "C7", "D3", "E12", "G5", "Floor", "Tribune W", "Tribune E"];
const NOTES_L = ["", "", "", "Ticketportal", "Official app, account 2", "Presale code", "GoOut", "Resale via friend"];
const TODAY = d(2026, 12, 4);

const lots = EVENTS.map(([event, eventDate, cost, mult], i) => {
  const qty = pick([2, 2, 3, 4, 4, 6]);
  const start = int(1, 30);
  const lot = { id: id(), event, eventDate, qty, cost, sector: pick(SECTORS), row: String(int(1, 25)), seats: `${start}-${start + qty - 1}`, notes: pick(NOTES_L), sales: [] };
  const past = eventDate < TODAY;
  // past events: sold out; future events: some sold, some partly, some unsold
  let left = past ? qty : pick([0, 0, Math.floor(qty / 2), qty]);
  if (i === 7) mult = 0.8; // one deal that lost money
  if (i === 10 || i === 12) { lot.qty = 4; lot.seats = `${start}-${start + 3}`; left = 2; } // partly sold groups
  let n = 0;
  while (left > 0) {
    const q = Math.min(left, pick([1, 2, 2, 4]));
    const ev = new Date(eventDate + "T00:00:00");
    const sale = new Date(Math.min(ev.getTime() - int(2, 25) * 864e5, new Date(TODAY + "T00:00:00").getTime() - int(1, 10) * 864e5));
    const price = Math.round(cost * mult * (0.9 + rnd() * 0.25));
    lot.sales.push({ id: id(), date: sale.toISOString().slice(0, 10), qty: q, price, fee: 0 });
    left -= q; if (++n > 5) break;
  }
  const sold = lot.sales.reduce((a, x) => a + x.qty, 0);
  lot.transfer = past ? "yes" : sold === 0 ? "no" : pick(["yes", "pending", "no"]);
  lot.transferred = lot.transfer === "yes";
  return lot;
});

const CLIENTS = ["Tomas N.", "Klara V.", "Marek D.", "Anna S.", "Jakub P.", "Eva K.", "Lukas H.", "Petra M.", "Ondrej B.", "Sara L.", "Filip R.", "Nikola T."];
const NOTES_P = ["", "", "", "Paid by bank transfer", "Repeat client", "Wants seats together", "Cash on pickup", "Referred by Marek"];
const pulls = [];
for (let i = 0; i < 30; i++) {
  const [event, eventDate] = pick(EVENTS);
  const date = d(2026, pick([9, 10, 10, 11, 11, 11, 12]), int(1, 28));
  if (date > TODAY) { i--; continue; }
  const qty = pick([1, 2, 2, 2, 3, 4]);
  const profit = i === 11 ? -15 : Math.round(qty * (8 + rnd() * 22));
  const old = date < d(2026, 11, 15);
  pulls.push({ id: id(), date, client: pick(CLIENTS), event, eventDate, qty, profit, sector: "", row: "", seats: "", transferred: old ? rnd() < 0.85 : rnd() < 0.4, paid: old ? rnd() < 0.7 : rnd() < 0.25, notes: pick(NOTES_P) });
}
pulls.sort((a, b) => b.date.localeCompare(a.date));

const out = process.argv[2];
writeFileSync(out, JSON.stringify({ lots, pulls }, null, 0) + "\n");
const prof = lots.reduce((a, l) => a + l.sales.reduce((b, x) => b + x.qty * (x.price - l.cost), 0), 0);
console.log(`lots ${lots.length} (${lots.filter(l => !l.sales.length).length} unsold, ${lots.filter(l => l.sales.length && l.sales.reduce((a, x) => a + x.qty, 0) < l.qty).length} partly), pulls ${pulls.length}, resale profit €${prof}, pulling profit €${pulls.reduce((a, p) => a + p.profit, 0)}, paid ${pulls.filter(p => p.paid).length}, transferred ${pulls.filter(p => p.transferred).length}`);
