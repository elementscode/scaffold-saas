import { test, equal } from "@elements/app";
import { BRACKET, priceQuote } from "./quote";

test("the example quote", () => {
  test("setup is spread over the run, so a longer run has a lower unit price", () => {
    equal(priceQuote(BRACKET, 100).setupCents, 180);
    equal(priceQuote(BRACKET, 100).unitCents, 2227);
    equal(priceQuote(BRACKET, 500).unitCents, 2042);
  });

  test("a small run pays the finish's lot minimum", () => {
    equal(priceQuote(BRACKET, 25).finishCents, 340);
    equal(priceQuote(BRACKET, 500).finishCents, 110);
  });

  test("the total is the unit price times the quantity", () => {
    const price = priceQuote(BRACKET, 25);

    equal(price.totalCents, price.unitCents * 25);
  });
});
