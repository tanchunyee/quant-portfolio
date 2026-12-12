export const terms = {
  bp: "Basis point: 0.01%.\n30 bp on a $10,000 trade is $30.",
  t: "t-statistic: the average result divided by its own uncertainty.\nNear 0 means it could easily be luck. I treat 3 or more as strong evidence.",
  perp: "Perpetual contract: follows the price of a stock without owning it, and never expires.",
  beta: "Beta: how much a stock usually moves when the index moves by 1%.",
  short: "Selling first and buying back later, which makes money if the price falls.",
  hedge: "A second trade that cancels out most of the price risk of the first one.",
  halfspread: "The gap between the best buying and selling prices. Each trade pays about half of it.",
  oos: "Data that played no part in choosing the rule.",
} as const;
