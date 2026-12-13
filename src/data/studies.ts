// Every study, in reading order within its group. The menu, the home page, the study pages and the links between them all read this.
import ai from "./ai_ideas.json";
import cert from "./certificates.json";
import china from "./china_model.json";
import gap from "./stock_gap.json";
import hyundai from "./hyundai.json";
import inside from "./inside_weekend.json";
import jumps from "./jumps.json";
import listings from "./listings.json";
import mm from "./market_making.json";
import nifty from "./nifty.json";
import over from "./oversized.json";
import ph from "./philippines.json";
import size from "./order_size.json";
import two from "./two_exchanges.json";
import asia from "./asia.json";
import exdiv from "./exdiv.json";
import live from "./live.json";
import probe from "./probe.json";
import reopen from "./reopen.json";
import screen from "./screen.json";
import sim from "./sim.json";
import { neg, num, usd, word, Word } from "./format";

const sessions = (...b: string[]) => live.sessions.filter((s) => b.includes(s.book)).length;
export const probeCost = Math.round((Math.abs(probe.pnl_before_commission) + probe.commission_usd + probe.hedge_fee_usd) / 10) * 10;
export const asiaPnl = live.by_book.krjp + live.by_book.cn;

export const groups = [
  { id: "traded", title: "Strategies traded live", about: "These four went as far as real orders. If you only read one, I suggest the passive fill test, which compares a simulator with realised fills." },
  { id: "tested", title: "Strategies backtested only", about: "Each of these is a trading rule with a result net of costs. Some were profitable in the backtest, but none had enough edge or capacity to trade." },
  { id: "questions", title: "Market microstructure", about: "These look at price discovery, order flow and liquidity. The answers inform strategy design even when there is nothing to trade directly." },
  { id: "lessons", title: "Research methodology", about: "These are about the testing itself: multiple testing, data quality, and whether a model adds anything." },
] as const;

export interface Study {
  slug: string; group: (typeof groups)[number]["id"]; nav: string; measure?: string; title: string; question: string; answer: string;
  market: string; data: string; backtest: string; live: string; decision: string;
}
export const studies: Study[] = [
  {
    slug: "weekend-moves", group: "traded", nav: "Weekend reversal, US equities",
    title: "Weekend reversal in US equity perpetuals",
    question: "US equity perpetuals trade through the weekend while the cash market is closed. Do their weekend moves reverse when the reference price returns?",
    answer: `Partly, in the backtest. Fading weekend moves earned ${Math.round(reopen.test.net_bp)} bp a trade net of costs, but the effect decayed over the year. I traded it on three weekends, lost $${Math.abs(live.by_book.reopen).toFixed(2)} and stopped.`,
    market: "US equity perpetuals on Hyperliquid",
    data: `Hourly prices for ${reopen.stocks} stocks over ${reopen.test.n_periods} weekends, April to October 2026`,
    backtest: `${Math.round(reopen.test.net_bp)} bp a trade, t = ${reopen.test.t.toFixed(1)}`,
    live: `${usd(live.by_book.reopen)} over ${sessions("reopen")} weekends`,
    decision: "Stopped",
  },
  {
    slug: "asia-before-the-open", group: "traded", nav: "Pre-open reversal, Asian equities",
    title: "Pre-open reversal in Asian equity perpetuals",
    question: "If weekend moves partly reverse, do overnight moves in Korean, Japanese, Chinese and Hong Kong equities do the same around the home open?",
    answer: `Yes in the backtest, and by more than the weekend moves. Live, it lost $${Math.abs(asiaPnl).toFixed(0)} in ${sessions("krjp", "cn")} sessions, most of it at one Hong Kong open, and I paused it.`,
    market: "Perpetuals on ten Asian stocks, on Hyperliquid",
    data: `${asia.trades} trades on ${asia.days} days, May to November 2026`,
    backtest: `${Math.round(asia.net_bp)} bp a trade, t = ${asia.t.toFixed(1)}`,
    live: `${usd(asiaPnl)} over ${sessions("krjp", "cn")} sessions`,
    decision: "Paused",
  },
  {
    slug: "simulated-fills", group: "traded", nav: "Passive fills, extended hours",
    title: "Passive fills in extended-hours trading",
    question: "A simulation showed a large profit from passive limit orders in US equities outside regular hours. Would those orders really be filled?",
    answer: `Fewer than half of them. I rested real one-share orders for two and a half days. Of ${probe.through} that the simulator would have filled, the market filled ${probe.filled}, so I dropped the strategy.`,
    market: "US equities, pre-market, post-market and overnight",
    data: "Five days of recorded trades and quotes, then two and a half days of real orders",
    backtest: `${Math.round(sim["75"].net_bp)} bp a fill over ${sim["75"].fills} fills`,
    live: `${probe.filled} of ${probe.through} orders filled, cost about $${probeCost}`,
    decision: "Dropped",
  },
  {
    slug: "market-making", group: "traded", nav: "Market making, US equities",
    title: "Market making in US equities",
    question: "Can I earn the spread in US equities through a retail broker, quoting one share at a time?",
    answer: `No, not at the settings I used. I roughly broke even gross and lost a little net. In the longest run I won ${mm.stages.rth50.wins} trades and lost ${mm.stages.rth50.losses}, but the average loss was more than twice the average win because of adverse selection.`,
    market: "US equities, through a broker in Singapore",
    data: `${mm.total_trades} one-share round trips on 11 December 2026`,
    measure: "Longest run, gross", backtest: `+$${mm.stages.rth50.gross.toFixed(2)} over ${mm.stages.rth50.trades} trades`,
    live: `${usd(mm.total_net)} over ${mm.total_trades} trades, all runs`,
    decision: "Working on entry selection",
  },
  {
    slug: "singapore-dividends", group: "tested", nav: "Ex-dividend capture, SGX",
    title: "Ex-dividend capture on the Singapore Exchange",
    question: "Do Singapore stocks open lower by the full dividend on the ex-date, and can any shortfall be captured between the closing and opening auctions?",
    answer: `They under-adjust. The opening price typically fell by ${Math.round(exdiv.drop * 100)}% of the dividend, and holding over the ex-date earned ${Math.round(exdiv.net_bp)} bp an event net of fees. The opening auctions are too thin for it to scale.`,
    market: "Singapore Exchange equities",
    data: `${exdiv.events} dividend events in ${exdiv.stocks} stocks, 2015 to 2026`,
    backtest: `${Math.round(exdiv.net_bp)} bp an event, t = ${exdiv.t.toFixed(1)}`,
    live: "Not traded",
    decision: "Too little capacity",
  },
  {
    slug: "stock-and-contract", group: "tested", nav: "Equity–perpetual basis reversion",
    title: "Basis reversion between equities and perpetuals",
    question: "Does the basis between a US stock and its perpetual mean-revert strongly enough to trade when it is unusually wide?",
    answer: `It did in ${gap.cheap} liquid large caps, for most of a year. The trade earned ${gap.cheap_all.net} bp net of costs on average, but only ${gap.cheap_after.net} bp since June 2026.`,
    market: "US equities and their perpetuals on Hyperliquid",
    data: `${gap.symbols} stocks, hourly, November 2025 to October 2026`,
    backtest: `${gap.cheap_all.net} bp a trade in the ${gap.cheap} lowest-cost stocks, t = ${gap.cheap_all.t}`,
    live: "Not traded",
    decision: "Paused, the edge has decayed",
  },
  {
    slug: "price-jumps", group: "tested", nav: "Cross-venue lead-lag",
    title: "Cross-venue lead-lag after price jumps",
    question: "When a US stock jumps at a broker in extended hours, does its perpetual on Hyperliquid follow slowly enough to trade?",
    answer: `It follows, but most of the move is over by the time the price reaches my server. Trading on arrival earned ${jumps.delays[2].net} bp on average with a hit rate below 50%. With half a second of latency it lost ${Math.abs(jumps.delays[5].net)} bp.`,
    market: "US equities in extended hours, and their perpetuals on Hyperliquid",
    data: `${jumps.events} jumps of 40 bp or more in ${jumps.symbols} stocks, 30 November to 4 December 2026`,
    backtest: `${jumps.delays[2].net} bp a trade, t = ${jumps.delays[2].t.toFixed(1)}`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "inside-the-weekend", group: "tested", nav: "Intra-weekend mean reversion",
    title: "Mean reversion inside the weekend",
    question: "Weekend moves partly reverse at the reopening. Do prices also mean-revert during the weekend, early enough to trade before then?",
    answer: `They do, but by less than the cost of trading. Only ${inside.all.positive} of 25 parameter combinations was profitable net of costs, which chance alone could produce. Most of the reversal comes when the oracle resumes.`,
    market: "US equity perpetuals on Hyperliquid",
    data: `Hourly prices over ${inside.weekends} weekends, March to November 2026`,
    backtest: `${inside.all.positive} of 25 versions profitable, best t = ${inside.all.best_t}`,
    live: "Not traded",
    decision: "Keep trading the reopening only",
  },
  {
    slug: "oversized-orders", group: "tested", nav: "Liquidity for outsized orders",
    title: "Providing liquidity to outsized orders",
    question: "A large order can push an illiquid perpetual far from fair value for a few minutes. Is it profitable to rest passive orders at that distance across every contract?",
    answer: `Not as a general rule. I selected the best distance for each of ${over.contracts} contracts on the first half of the data. ${over.chosen} were profitable in sample, and only ${over.still} of those stayed profitable out of sample.`,
    market: "Every sufficiently liquid perpetual on Hyperliquid",
    data: `${over.contracts} contracts, ${over.days} days of five-minute prices, November 2026`,
    backtest: `Median ${neg(over.test_med)} bp a fill out of sample`,
    live: "Not traded",
    decision: "Dropped as a general rule",
  },
  {
    slug: "philippine-spikes", group: "tested", nav: "Post-spike momentum, Manila",
    title: "Momentum after price spikes in the Philippines",
    question: "Small Philippine stocks sometimes gain 20% or more on abnormal volume. Does the momentum persist for a buyer who enters afterwards?",
    answer: `No. Buying at the next open and holding for five days lost ${Math.abs(ph.base.net)}% on average net of costs. All ${ph.cells} combinations of entry lag and holding period lost money, and so did every year from 2015 to 2026.`,
    market: "Philippine Stock Exchange equities",
    data: `${ph.events} price spikes in ${ph.stocks} stocks, 2015 to 2026`,
    backtest: `${neg(ph.base.net)}% a trade, t = ${neg(ph.base.t)}`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "order-size", group: "questions", nav: "Is trade size informative?",
    title: "Is trade size informative?",
    question: "Large orders are often assumed to be informed. Does the price keep drifting in the direction of a large trade?",
    answer: "Yes, but only slightly. After the largest 1% of trades, the price moves about 1 bp further than after small ones, which is less than the cost of trading on it.",
    market: "US equities at a broker, and their perpetuals on Hyperliquid",
    data: `${Math.round(size.trades / 1e6)} million trades in ${size.symbols} stocks, 14 to 19 October 2026`,
    measure: "Markout after the largest 1%", backtest: `${size.sets.hl_closed[4].bp.toFixed(1)} bp in a minute, against a cost of ${size.cost_min} bp or more`,
    live: "Not traded",
    decision: "Not tradable alone",
  },
  {
    slug: "hyundai", group: "questions", nav: "Price discovery in Hyundai",
    title: "Price discovery in Hyundai Motor",
    question: "Hyundai trades in Seoul and as a perpetual on Hyperliquid. When the two prices diverge, which one leads, and can the convergence be traded?",
    answer: `The perpetual leads, and the share price moves to meet it. Trading the convergence still loses, because fees and the Korean transaction tax come to ${Math.round(hyundai.fees)} bp.`,
    market: "Hyundai Motor shares in Seoul, and the perpetual on Hyperliquid",
    data: `Second-by-second prices on ${hyundai.days} Korean trading days, October and November 2026`,
    backtest: `${neg(Math.max(...hyundai.trades.map((t) => t.net)))} bp a trade at the best threshold`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "leveraged-certificates", group: "questions", nav: "Stale quotes in SGX certificates",
    title: "Are SGX leverage certificates stale while New York is closed?",
    question: "The Singapore Exchange lists daily leverage certificates on foreign stocks. Do issuers keep their quotes current when the underlying cash market is shut?",
    answer: "Yes. Certificates on US stocks tracked the Hyperliquid perpetual one for one while New York was closed, with no measurable lag. Those on Hong Kong stocks barely traded while Hong Kong was shut.",
    market: "Daily leverage certificates on the Singapore Exchange",
    data: `${cert.certificates} certificates on ${cert.underlyings} stocks and commodities, five days in November 2026`,
    measure: "Lagged response", backtest: `${Math.abs(cert.groups.US.late[0]).toFixed(2)} ± ${cert.groups.US.late[1].toFixed(2)} in US stocks, where 0 means no lag`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "indian-index", group: "questions", nav: "Order flow in a Nifty perpetual",
    title: "Order flow in a Nifty 50 perpetual",
    question: "If I made markets in a perpetual on India’s Nifty 50 index, which flow would be profitable to trade against and which would be informed?",
    answer: `Orders of $3,000 or more overpay and then revert, which pays the liquidity provider. Orders of $300 to $1,000 tend to be informed. On orders of $1,000 or more, all providers together earned about $${num(nifty.pool_30m)} in a month.`,
    market: "The Nifty 50 perpetual on Hyperliquid",
    data: `${num(nifty.orders)} orders over ${nifty.days} days, October and November 2026`,
    measure: "Revenue pool, all providers", backtest: `About $${num(nifty.pool_30m)} in a month, orders of $1,000 or more`,
    live: "Not traded",
    decision: "Too small for now",
  },
  {
    slug: "new-listings", group: "questions", nav: "Spreads in new listings",
    title: "How long do spreads stay wide in new listings?",
    question: "New perpetuals launch with few market makers. How long do wide spreads last, and is that long enough for a small participant to quote profitably?",
    answer: `About two days. The estimated spread starts near ${Math.round(listings.ages[0].spread)} bp and falls to about ${Math.round(listings.ages[3].spread)} bp within the week as market makers arrive.`,
    market: "New perpetuals on Hyperliquid",
    data: `${listings.contracts} new listings and ${listings.control.contracts} established contracts, October and November 2026`,
    measure: "Revenue pool, all providers", backtest: `About $${listings.ages[0].pool} to $${listings.ages[1].pool} a day per contract in the first two days, before costs`,
    live: "Not traded",
    decision: "Needs data from the moment of listing",
  },
  {
    slug: "fifty-strategies", group: "lessons", nav: "Screening 50 strategies",
    title: "Screening 50 strategies against a higher hurdle",
    question: "Do well-known strategies, most of them from published papers, survive costs on this exchange?",
    answer: `Mostly not. ${screen.verdicts.DEAD} of the 50 had no edge. The only two that passed were versions of the weekend reversal, and one of them improved on my original rule.`,
    market: "Equity, index, commodity, FX and crypto perpetuals on Hyperliquid",
    data: "About seven months of hourly prices, plus funding rates, order books, earnings and dividend dates",
    backtest: `${screen.verdicts.PROMISING} of 50 passed`,
    live: "Not traded separately",
    decision: "Better weekend rule adopted",
  },
  {
    slug: "two-exchanges", group: "lessons", nav: "Arbitrage from a stale feed",
    title: "An arbitrage created by a stale feed",
    question: "The same equity perpetuals trade on Hyperliquid and on another exchange, Lighter. Is there a cross-exchange arbitrage?",
    answer: `Only in the wrong data. Quotes recorded on my laptop showed ${two.home.rules["4"].trades} round trips in half an hour. Replacing one feed with a recording from a server near the exchange left ${two.server.rules["4"].trades}.`,
    market: `Perpetuals on ${two.stocks} US stocks, on Hyperliquid and Lighter`,
    data: `The same ${two.minutes} minutes on 21 October 2026, recorded twice`,
    backtest: `+${two.server.rules["4"].total} bp in total, down from +${two.home.rules["4"].total}`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "when-to-stand-aside", group: "lessons", nav: "A regime filter for the Asian strategy",
    title: "A regime filter for the Asian strategy",
    question: "The Asian strategy lost most of its money in Chinese and Hong Kong stocks. Could a regime model have identified which nights to skip?",
    answer: "No. The model separated nights into two regimes, but expected the trade to be profitable in both, so it never skipped one. A simpler rule based on Nvidia helped in the last two weeks and cost money before that.",
    market: "Perpetuals on five Chinese and Hong Kong stocks, on Hyperliquid",
    data: `${china.trades} candidate trades, August to November 2026`,
    backtest: `Same ${Math.round(china.models["B0 always fade"].bp)} bp a trade with or without the model`,
    live: "Not traded",
    decision: "No filter added, Chinese stocks stay paused",
  },
  {
    slug: "ideas-from-ai", group: "lessons", nav: "Strategy ideas from an LLM",
    title: "Generating strategy ideas with a language model",
    question: "If a language model is given a description of the exchange and the backtest result of each idea it proposes, does it converge on a viable strategy?",
    answer: `Not in twelve attempts. ${Word(ai.ideas.filter((i) => i.verdict === "DEAD").length)} ideas failed the backtest and ${word(ai.ideas.filter((i) => i.verdict === "UNTESTABLE").length)} never generated a trade. The closest was the weekend strategy I already had.`,
    market: "Perpetuals on Hyperliquid",
    data: "About seven months of hourly prices, plus funding rates",
    backtest: "0 of 12 passed",
    live: "Not traded",
    decision: "Stopped",
  },
];
