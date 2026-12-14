// Short definitions shown on hover, tap or focus the first time a term appears on a page.
export const terms = {
  bp: "Basis point: 0.01%.",
  t: "The average return divided by its standard error, with correlated trades grouped together.\nMy usual hurdle is 3.",
  perp: "Perpetual future: tracks the price of an underlying without an expiry date.",
  reference: "The outside price of the underlying, which Hyperliquid uses for margin and funding.\nFor US stocks it runs from Sunday 20:00 to Friday 20:00 ET.",
  beta: "Sensitivity of a stock’s return to the index return, estimated on trailing returns.",
  residual: "The part of a return left after removing beta times the index return.",
  neutral: "Equal dollar amounts long and short.",
  basis: "The price of the perpetual relative to its underlying.",
  funding: "Periodic payments between longs and shorts that keep a perpetual close to its reference price.",
  short: "Sell borrowed stock or a future, to profit from a fall in price.",
  hedge: "An offsetting position in the perpetual, which removes most of the directional risk.",
  halfspread: "The cost of crossing from the mid to the best bid or offer.",
  through: "The market trades at a price worse than my resting order.",
  adverse: "The tendency of passive orders to fill just before the price moves against them.",
  markout: "The change in price after a fill, signed so that a positive value is a gain.",
  oos: "Data that played no part in choosing the rule.",
} as const;
