// The five studies in reading order. The home page, the study pages and the links between them all read this.
import asia from "./asia.json";
import exdiv from "./exdiv.json";
import live from "./live.json";
import probe from "./probe.json";
import reopen from "./reopen.json";
import screen from "./screen.json";
import sim from "./sim.json";

const usd = (v: number) => `${v < 0 ? "−" : "+"}$${Math.abs(v).toFixed(2)}`;
const sessions = (...b: string[]) => live.sessions.filter((s) => b.includes(s.book)).length;
export const probeCost = Math.round((Math.abs(probe.pnl_before_commission) + probe.commission_usd + probe.hedge_fee_usd) / 10) * 10;
export const asiaPnl = live.by_book.krjp + live.by_book.cn;

export interface Study {
  slug: string; title: string; question: string; answer: string;
  market: string; data: string; backtest: string; live: string; decision: string;
}
export const studies: Study[] = [
  {
    slug: "weekend-moves",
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
    slug: "fifty-strategies",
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
    slug: "singapore-dividends",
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
    slug: "asia-before-the-open",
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
    slug: "simulated-fills",
    title: "Waiting orders outside market hours",
    question: "A simulation showed a large profit from orders that wait for someone else to trade against them. Would those orders really be filled?",
    answer: `Fewer than half of them. I placed real one-share orders for two and a half days. Of ${probe.through} that the simulator would have filled, the market filled ${probe.filled}, so I dropped the strategy.`,
    market: "US stocks before the open, after the close and overnight",
    data: "Five days of recorded trades and quotes, then two and a half days of real orders",
    backtest: `${Math.round(sim["75"].net_bp)} bp a fill over ${sim["75"].fills} fills`,
    live: `${probe.filled} of ${probe.through} orders filled, cost about $${probeCost}`,
    decision: "Dropped",
  },
];
