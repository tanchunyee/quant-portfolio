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
  { id: "main", title: "Main studies", about: "These five go into the most detail. They are in the order I did them, and each leads to the next. If you only have time for one, I suggest the last, which compares a simulation with real orders." },
  { id: "closed", title: "When markets are closed", about: "Two attempts to get more out of the idea behind the weekend and Asian strategies." },
  { id: "flow", title: "Market making and order flow", about: "These look at the other side of a trade: quoting prices, waiting for someone to accept them, and finding out who that is." },
  { id: "gaps", title: "Signals and price gaps", about: "The same stock trades in several places. These ask whether a price in one place predicts a price in another, or can be traded against it." },
  { id: "other", title: "Other markets and methods", about: "One study of a different stock market, and one of asking an AI model for trading ideas." },
] as const;

export interface Study {
  slug: string; group: (typeof groups)[number]["id"]; nav: string; real?: boolean; measure?: string; title: string; question: string; answer: string;
  market: string; data: string; backtest: string; live: string; decision: string;
}
export const studies: Study[] = [
  {
    slug: "weekend-moves", group: "main", nav: "Weekend moves in US stocks", real: true,
    title: "Weekend moves in US stocks",
    question: "Some contracts on US stocks trade all weekend while the stock market is closed. Do their weekend price moves reverse when the market comes back?",
    answer: `In the historical data, partly. Betting on a reversal made an average of 0.${Math.round(reopen.test.net_bp)}% a trade after costs. The effect weakened over the year. I traded it on three weekends, lost $${Math.abs(live.by_book.reopen).toFixed(2)} and stopped.`,
    market: "Contracts on US stocks, traded on Hyperliquid",
    data: `Hourly prices for ${reopen.stocks} stocks over ${reopen.test.n_periods} weekends, April to October 2026`,
    backtest: `${Math.round(reopen.test.net_bp)} bp a trade, t = ${reopen.test.t.toFixed(1)}`,
    live: `${usd(live.by_book.reopen)} over ${sessions("reopen")} weekends`,
    decision: "Stopped",
  },
  {
    slug: "fifty-strategies", group: "main", nav: "Screen of 50 strategies",
    title: "A screen of 50 strategies",
    question: "Do well-known trading strategies, most of them from published papers, make money on this exchange after costs?",
    answer: `Mostly not. ${screen.verdicts.DEAD} of the 50 had no edge. The only two that passed were versions of the weekend strategy, and one of them improved on my original rule.`,
    market: "Stock, index, commodity, currency and crypto contracts on Hyperliquid",
    data: "About seven months of hourly prices, plus funding rates, order books, earnings and dividend dates",
    backtest: `${screen.verdicts.PROMISING} of 50 passed`,
    live: "Not traded separately",
    decision: "Better weekend rule adopted",
  },
  {
    slug: "singapore-dividends", group: "main", nav: "Dividends in Singapore",
    title: "Dividend openings in Singapore",
    question: "When a share stops carrying the right to its next dividend, its price should open lower by the size of that dividend. Does it, on the Singapore Exchange?",
    answer: `Not fully. The opening price typically fell by ${Math.round(exdiv.drop * 100)}% of the dividend, and buying before the drop made an average of 0.${Math.round(exdiv.net_bp)}% an event after fees. The opening auctions are too small to make much money from it.`,
    market: "Shares on the Singapore Exchange",
    data: `${exdiv.events} dividend events in ${exdiv.stocks} stocks, 2015 to 2026`,
    backtest: `${Math.round(exdiv.net_bp)} bp an event, t = ${exdiv.t.toFixed(1)}`,
    live: "Not traded",
    decision: "Too small to pursue",
  },
  {
    slug: "asia-before-the-open", group: "main", nav: "Asian stocks at the open", real: true,
    title: "Asian stocks around the home open",
    question: "If weekend moves partly reverse, do overnight moves in Korean, Japanese, Chinese and Hong Kong stocks do the same when their home markets wake up?",
    answer: `In the historical data, yes, by more than the weekend moves did. With real money it lost $${Math.abs(asiaPnl).toFixed(0)} in ${sessions("krjp", "cn")} sessions, most of it on one morning in Hong Kong, and I paused it.`,
    market: "Contracts on ten Asian stocks, traded on Hyperliquid",
    data: `${asia.trades} trades on ${asia.days} days, May to November 2026`,
    backtest: `${Math.round(asia.net_bp)} bp a trade, t = ${asia.t.toFixed(1)}`,
    live: `${usd(asiaPnl)} over ${sessions("krjp", "cn")} sessions`,
    decision: "Paused",
  },
  {
    slug: "simulated-fills", group: "main", nav: "Waiting orders", real: true,
    title: "Waiting orders outside market hours",
    question: "A simulation showed a large profit from orders that wait for someone else to trade against them. Would those orders really be filled?",
    answer: `Fewer than half of them. I placed real one-share orders for two and a half days. Of ${probe.through} that the simulator would have filled, the market filled ${probe.filled}, so I dropped the strategy.`,
    market: "US stocks before the open, after the close and overnight",
    data: "Five days of recorded trades and quotes, then two and a half days of real orders",
    backtest: `${Math.round(sim["75"].net_bp)} bp a fill over ${sim["75"].fills} fills`,
    live: `${probe.filled} of ${probe.through} orders filled, cost about $${probeCost}`,
    decision: "Dropped",
  },
  {
    slug: "inside-the-weekend", group: "closed", nav: "Trading inside the weekend",
    title: "Trading inside the weekend",
    question: "Weekend moves partly reverse when the stock market comes back. Do prices also reverse during the weekend, early enough to trade on before then?",
    answer: `They do, but by too little. Weekend prices reverse more than weekday prices, yet only ${inside.all.positive} of 25 versions of the trade made money after costs, and that one could be luck. Most of the reversal comes when the outside price feed returns.`,
    market: "Contracts on US stocks, traded on Hyperliquid",
    data: `Hourly prices over ${inside.weekends} weekends, March to November 2026`,
    backtest: `${inside.all.positive} of 25 versions profitable, best t = ${inside.all.best_t}`,
    live: "Not traded",
    decision: "Keep trading the reopening only",
  },
  {
    slug: "when-to-stand-aside", group: "closed", nav: "When to skip Chinese stocks",
    title: "When to stand aside in Chinese stocks",
    question: "The Asian strategy lost most of its money in Chinese and Hong Kong stocks. Could a model have told me which nights to skip?",
    answer: "No. The model sorted nights into two types, but the strategy was expected to make money on both, so it never skipped one. A simpler rule based on Nvidia looked good for the last two weeks and lost money before that.",
    market: "Contracts on five Chinese and Hong Kong stocks, traded on Hyperliquid",
    data: `${china.trades} possible trades, August to November 2026`,
    backtest: `Same ${Math.round(china.models["B0 always fade"].bp)} bp a trade with or without the model`,
    live: "Not traded",
    decision: "No filter added, Chinese stocks stay paused",
  },
  {
    slug: "market-making", group: "flow", nav: "Market making, real orders", real: true,
    title: "Market making with real orders",
    question: "A market maker quotes a price to buy and a price to sell, and earns the gap between them. Can I do that in US stocks with one share at a time?",
    answer: `I roughly broke even before fees and lost a little after them. In the longest run I won ${mm.stages.rth50.wins} trades and lost ${mm.stages.rth50.losses}, but the average loss was more than twice the average win.`,
    market: "US stocks, through a broker in Singapore",
    data: `${mm.total_trades} completed trades of one share on 11 December 2026`,
    measure: "Longest run, before fees", backtest: `+$${mm.stages.rth50.gross.toFixed(2)} over ${mm.stages.rth50.trades} trades`,
    live: `${usd(mm.total_net)} over ${mm.total_trades} trades, all runs`,
    decision: "Work on which trades to enter",
  },
  {
    slug: "oversized-orders", group: "flow", nav: "Catching oversized orders",
    title: "Catching oversized orders",
    question: "A large order can push a thinly traded contract far from its fair price for a few minutes. Does it pay to leave orders waiting out there on every contract?",
    answer: `Not as a general rule. I picked the best distance for each of ${over.contracts} contracts on the first half of the data. ${over.chosen} looked profitable, and ${over.still} of those were still profitable in the second half.`,
    market: "Every contract with enough trading on Hyperliquid",
    data: `${over.contracts} contracts, ${over.days} days of five-minute prices, November 2026`,
    backtest: `Middle result ${neg(over.test_med)} bp a fill on new data`,
    live: "Not traded",
    decision: "Dropped as a general rule",
  },
  {
    slug: "indian-index", group: "flow", nav: "Who trades an Indian index",
    title: "Who trades an Indian index contract",
    question: "If I quoted prices on a contract that follows India’s Nifty 50 index, who would I be trading with, and would I make money from them?",
    answer: `Orders of $3,000 or more overpay and the price then comes back, which is good for whoever took the other side. Orders of $300 to $1,000 tend to be right. Everyone quoting prices on the larger orders made about $${num(nifty.pool_30m)} between them in a month.`,
    market: "The Nifty 50 index contract on Hyperliquid",
    data: `${num(nifty.orders)} orders over ${nifty.days} days, October and November 2026`,
    measure: "Earned by all quoters", backtest: `About $${num(nifty.pool_30m)} in a month, orders of $1,000 or more`,
    live: "Not traded",
    decision: "Too small for now",
  },
  {
    slug: "new-listings", group: "flow", nav: "Newly listed contracts",
    title: "Newly listed contracts",
    question: "When an exchange lists a new contract, few people are quoting prices on it yet. Is that a good time to be one of them?",
    answer: `For about two days. The gap between buying and selling prices starts near ${Math.round(listings.ages[0].spread)} bp and falls to about ${Math.round(listings.ages[3].spread)} bp within the week, as more market makers arrive.`,
    market: "New contracts on Hyperliquid",
    data: `${listings.contracts} new listings and ${listings.control.contracts} established contracts, October and November 2026`,
    measure: "Available to all quoters", backtest: `About $${listings.ages[0].pool} to $${listings.ages[1].pool} a day per contract in the first two days, before costs`,
    live: "Not traded",
    decision: "Needs data from the moment of listing",
  },
  {
    slug: "order-size", group: "gaps", nav: "Does order size matter",
    title: "Does the size of an order predict the price",
    question: "Large orders are often thought to come from people who know something. Does the price keep moving the way a large order went?",
    answer: "Yes, but only slightly. After the largest 1% of orders, the price moves about 1 bp further than after small ones. That is less than the cost of trading on it.",
    market: "US stocks at a broker, and their contracts on Hyperliquid",
    data: `${Math.round(size.trades / 1e6)} million trades in ${size.symbols} stocks, 14 to 19 October 2026`,
    measure: "Move after the largest 1%", backtest: `${size.sets.hl_closed[4].bp.toFixed(1)} bp in a minute, against a cost of ${size.cost_min} bp or more`,
    live: "Not traded",
    decision: "Not usable alone",
  },
  {
    slug: "price-jumps", group: "gaps", nav: "Price jumps between venues",
    title: "Price jumps from a broker to Hyperliquid",
    question: "When a stock jumps at a US broker outside market hours, does its contract on Hyperliquid follow slowly enough to trade?",
    answer: `It follows, but most of the move is over by the time the news reaches my server. Trading the instant it arrives made ${jumps.delays[2].net} bp on average and lost money in more than half the cases. Half a second later it lost ${Math.abs(jumps.delays[5].net)} bp.`,
    market: "US stocks outside market hours, and their contracts on Hyperliquid",
    data: `${jumps.events} jumps of 40 bp or more in ${jumps.symbols} stocks, 30 November to 4 December 2026`,
    backtest: `${jumps.delays[2].net} bp a trade, t = ${jumps.delays[2].t.toFixed(1)}`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "stock-and-contract", group: "gaps", nav: "Stock and contract gap",
    title: "The gap between a stock and its contract",
    question: "Sometimes a contract drifts away from the price of its stock. Is the gap worth trading when it gets unusually wide?",
    answer: `It was, in about ${gap.cheap} heavily traded stocks, for most of a year. After costs it made ${gap.cheap_all.net} bp a trade on average, and only ${gap.cheap_after.net} bp since June 2026.`,
    market: "US stocks, and their contracts on Hyperliquid",
    data: `${gap.symbols} stocks, hourly, November 2025 to October 2026`,
    backtest: `${gap.cheap_all.net} bp a trade in the ${gap.cheap} cheapest stocks, t = ${gap.cheap_all.t}`,
    live: "Not traded",
    decision: "Paused, the edge has faded",
  },
  {
    slug: "hyundai", group: "gaps", nav: "Hyundai, share or contract",
    title: "Hyundai: which price moves first",
    question: "Hyundai trades in Seoul and as a contract on Hyperliquid. When the two prices disagree, which one was right, and can the gap be traded?",
    answer: `The contract was usually right, and the share price moved to meet it. Trading the gap still loses, because fees and Korean sales tax come to ${Math.round(hyundai.fees)} bp.`,
    market: "Hyundai Motor shares in Seoul, and the contract on Hyperliquid",
    data: `Second-by-second prices on ${hyundai.days} Korean trading days, October and November 2026`,
    backtest: `${neg(Math.max(...hyundai.trades.map((t) => t.net)))} bp a trade at the best setting`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "leveraged-certificates", group: "gaps", nav: "Certificates in Singapore",
    title: "Leveraged certificates in Singapore",
    question: "The Singapore Exchange lists certificates that multiply the daily move of foreign stocks. When those stocks’ home markets are shut, are the certificate prices out of date?",
    answer: "No. Certificates on US stocks followed the Hyperliquid contract one for one while New York was closed, with no delay I could measure. For Hong Kong stocks there was almost no trading to use while Hong Kong was shut.",
    market: "Daily leverage certificates on the Singapore Exchange",
    data: `${cert.certificates} certificates on ${cert.underlyings} stocks and commodities, five days in November 2026`,
    measure: "Delayed response", backtest: `${Math.abs(cert.groups.US.late[0]).toFixed(2)} ± ${cert.groups.US.late[1].toFixed(2)} in US stocks, where 0 means no delay`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "two-exchanges", group: "gaps", nav: "Arbitrage from a slow feed",
    title: "An arbitrage that came from a slow feed",
    question: "The same stock contracts trade on Hyperliquid and on another exchange, Lighter. Can I buy on the cheaper one and sell on the dearer one?",
    answer: `It looked that way until I changed the data. Prices recorded on my laptop showed ${two.home.rules["4"].trades} profitable round trips in half an hour. Prices recorded on a server for the same half hour showed ${two.server.rules["4"].trades}.`,
    market: `Contracts on ${two.stocks} US stocks, on Hyperliquid and Lighter`,
    data: `The same ${two.minutes} minutes on 21 October 2026, recorded twice`,
    backtest: `+${two.server.rules["4"].total} bp in total, down from +${two.home.rules["4"].total}`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "philippine-spikes", group: "other", nav: "Price spikes in Manila",
    title: "Following price spikes in the Philippines",
    question: "Small Philippine stocks sometimes jump 20% or more on heavy trading. Can you make money by buying after the jump?",
    answer: `No. Buying the next morning and holding for five days lost an average of ${Math.abs(ph.base.net)}% after costs. All ${ph.cells} combinations of waiting and holding time lost money, and so did every year from 2015 to 2026.`,
    market: "Shares on the Philippine Stock Exchange",
    data: `${ph.events} price spikes in ${ph.stocks} stocks, 2015 to 2026`,
    backtest: `${neg(ph.base.net)}% a trade, t = ${neg(ph.base.t)}`,
    live: "Not traded",
    decision: "Dropped",
  },
  {
    slug: "ideas-from-ai", group: "other", nav: "Trading ideas from an AI",
    title: "Trading ideas from an AI model",
    question: "If I describe the exchange to an AI model and ask for its best strategy, then show it the result and ask again, does it find something?",
    answer: `Not in twelve attempts. ${Word(ai.ideas.filter((i) => i.verdict === "DEAD").length)} ideas failed the test and ${word(ai.ideas.filter((i) => i.verdict === "UNTESTABLE").length)} never made a trade under their own rules. The closest one was the weekend strategy I already had.`,
    market: "Contracts on Hyperliquid",
    data: "About seven months of hourly prices, plus funding rates",
    backtest: "0 of 12 passed",
    live: "Not traded",
    decision: "Stopped",
  },
];
