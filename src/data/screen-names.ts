// Plain names for the 50 tests, by the id used in the research repository.
export const plain: Record<string, string> = {
  A1: "Buy crypto contracts with low funding, sell those with high funding", A2: "Hold a coin and sell its contract to collect funding", A3: "Collect the funding gap between Hyperliquid and Binance",
  A4: "Bet against crypto with extreme funding", A5: "Follow changes in the gap between contract and stock price", A6: "Trade price pressure around the hourly funding payment",
  A7: "Hold a stock and sell its contract to collect funding", A8: "Hold high-interest currencies against low-interest ones", A9: "Collect dividends by holding the stock against its contract", A10: "Trade contracts back towards the outside price within seconds",
  B1: "Bet against weekend moves", B2: "Bet against Saturday’s move, closing on Sunday", B3: "Bet against moves over market holidays", B4: "Bet against moves over daily breaks in futures trading",
  B5: "Bet against weekend moves, adjusted for the market", B6: "Trade crypto-related stocks after Bitcoin’s weekend move", B7: "Follow each stock’s overnight return", B8: "Follow the first half-hour into the last half-hour",
  B9: "Follow late-day moves caused by leveraged funds", B10: "Buy ahead of US central bank announcements", B11: "Follow price moves after earnings", B12: "Buy ahead of earnings", B13: "Bet against overnight moves", B14: "Follow Friday evening’s move into the weekend",
  C1: "Bet against last week’s stock moves", C2: "Bet against moves that common factors don’t explain", C3: "Follow trends in crypto, indices, commodities and currencies", C4: "Follow last week’s strongest coins", C5: "Bet against yesterday’s crypto moves when volatility is high",
  C6: "Buy low-beta stocks, sell high-beta stocks", C7: "Sell stocks with recent extreme gains", C8: "Buy stocks with unusually high volume", C9: "Trade smaller coins after Bitcoin moves", C10: "Sell newly listed contracts",
  D1: "Pairs trading in crypto", D2: "Gap between US and Brent crude oil", D3: "Ratios between gold and silver, platinum and palladium", D4: "Gap between the Nasdaq-100 and S&P 500", D5: "Index contract against its member stocks", D6: "Japan fund against the Nikkei and the yen",
  D7: "Sell leveraged funds against what they track", D8: "Energy stocks against crude oil", D9: "Same stock on different parts of Hyperliquid", D10: "Same contract on Hyperliquid and Lighter", D11: "Same coin on Hyperliquid and Binance", D12: "Follow Binance price moves on Hyperliquid",
  E1: "Follow imbalances in order flow", E2: "Quote on the side the order book favours", E3: "Quote only when informed traders seem absent", E4: "Bet against crowded positions",
};
export const families: Record<string, [string, string]> = {
  "Session/calendar": ["Time of day or week", "Moves around market closures, earnings and scheduled events"],
  "Relative value": ["Price gaps", "Two related prices that have moved apart"],
  "Funding/basis": ["Funding payments", "Regular payments between buyers and sellers of a contract"],
  Factor: ["Ranking", "Buy one group of stocks or coins and sell another, by past returns, volume or risk"],
  Microstructure: ["Order flow", "Signals from the order book over seconds or minutes"],
};
export const verdict: Record<string, string> = { DEAD: "No edge", WEAK: "Weak", PROMISING: "Passed", "ETF-LIKE": "Return too low", UNTESTABLE: "Too little data" };
