// Short names for the 50 tests, by the id used in the research repository.
export const plain: Record<string, string> = {
  A1: "Cross-sectional funding carry, crypto", A2: "Crypto cash-and-carry", A3: "Funding arbitrage, Hyperliquid against Binance", A4: "Fade extreme funding, crypto", A5: "Momentum in the equity basis", A6: "Price pressure around hourly funding", A7: "Equity cash-and-carry", A8: "FX carry", A9: "Dividend capture, stock against perpetual", A10: "Reversion to the oracle within seconds",
  B1: "Weekend reversal", B2: "Fade Saturday’s move, exit on Sunday", B3: "Holiday reversal", B4: "Fade moves over daily futures breaks", B5: "Weekend reversal, beta-adjusted", B6: "Crypto equities after Bitcoin’s weekend move", B7: "Overnight return momentum", B8: "Intraday momentum, first to last half-hour", B9: "Late-day flow from leveraged ETFs", B10: "Pre-FOMC drift", B11: "Post-earnings drift", B12: "Pre-earnings drift", B13: "Overnight reversal", B14: "Friday evening momentum into the weekend",
  C1: "One-week equity reversal", C2: "Residual reversal after factor returns", C3: "Trend following in crypto, indices, commodities and FX", C4: "One-week crypto momentum", C5: "One-day crypto reversal in high volatility", C6: "Low beta against high beta", C7: "Short stocks with extreme recent gains", C8: "Long stocks with abnormal volume", C9: "Altcoins lagging Bitcoin", C10: "Short newly listed contracts",
  D1: "Crypto pairs trading", D2: "WTI–Brent spread", D3: "Precious metal ratios", D4: "Nasdaq-100 against S&P 500", D5: "Index against its constituents", D6: "Japan ETF against the Nikkei and the yen", D7: "Short leveraged ETFs against their underlyings", D8: "Energy equities against crude", D9: "Same stock across Hyperliquid markets", D10: "Same contract, Hyperliquid against Lighter", D11: "Same coin, Hyperliquid against Binance", D12: "Binance to Hyperliquid lead-lag",
  E1: "Order-flow imbalance", E2: "Quote on the side favoured by book imbalance", E3: "Quote only when flow looks uninformed", E4: "Fade crowded positioning",
};
export const families: Record<string, [string, string]> = {
  "Session/calendar": ["Calendar and session", "Returns around market closures, earnings and scheduled events"],
  "Relative value": ["Relative value", "Convergence between related prices"],
  "Funding/basis": ["Funding and basis", "Carry from funding payments and the basis"],
  Factor: ["Cross-sectional factors", "Long-short portfolios sorted on past returns, volume or risk"],
  Microstructure: ["Microstructure", "Order-book and order-flow signals over seconds or minutes"],
};
export const verdict: Record<string, string> = { DEAD: "No edge", WEAK: "Weak", PROMISING: "Passed", "ETF-LIKE": "Return too low", UNTESTABLE: "Too little data" };
