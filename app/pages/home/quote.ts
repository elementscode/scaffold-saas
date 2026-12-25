/*
 * The example quote on the home page: one machined part priced at a
 * quantity from a shop's rates, the way the product the page describes
 * prices it. The numbers are an example and are not read from anywhere.
 */

/** A shop's rates and one part's costs. Money is in whole cents. */
export interface QuoteRates {
  materialCents: number;
  machineMinutes: number;
  machineRateCentsPerHour: number;
  setupCents: number;
  finishCentsPerPart: number;
  finishLotMinimumCents: number;

  /** The share of the price that is margin, such as 0.22. */
  margin: number;
}

/** The price of one part at a quantity, and the costs it is made of. */
export interface QuotePrice {
  quantity: number;
  materialCents: number;
  machiningCents: number;
  setupCents: number;
  finishCents: number;
  unitCents: number;
  totalCents: number;
}

/** The part the home page quotes: a small aluminum bracket. */
export const BRACKET: QuoteRates = {
  materialCents: 418,
  machineMinutes: 6.5,
  machineRateCentsPerHour: 9500,
  setupCents: 18000,
  finishCentsPerPart: 110,
  finishLotMinimumCents: 8500,
  margin: 0.22,
};

/** The quantities the home page offers. */
export const QUANTITIES = [25, 100, 500];

/**
 * Prices one part at a quantity. Setup is spread over the run, the finish
 * costs its lot minimum on a small run, and the margin is a share of the
 * price, so the price is the cost divided by one less the margin.
 */
export function priceQuote(rates: QuoteRates, quantity: number): QuotePrice {
  const machiningCents = Math.round((rates.machineMinutes / 60) * rates.machineRateCentsPerHour);
  const setupCents = Math.round(rates.setupCents / quantity);
  const finishCents = Math.max(rates.finishCentsPerPart, Math.round(rates.finishLotMinimumCents / quantity));
  const costCents = rates.materialCents + machiningCents + setupCents + finishCents;
  const unitCents = Math.round(costCents / (1 - rates.margin));

  return {
    quantity,
    materialCents: rates.materialCents,
    machiningCents,
    setupCents,
    finishCents,
    unitCents,
    totalCents: unitCents * quantity,
  };
}
