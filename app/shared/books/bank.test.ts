import { test, equal } from "@elements/app";
import * as bankFeeds from "@elements/bank-feeds";
import * as ledger from "@elements/accounting-ledger";
import { BankAccountKind } from "@elements/bank-feeds/models";
import { AccountKind } from "@elements/accounting-ledger/models";
import { bankSignedBalance, ledgerAccountIdFor } from "./bank";

test("bank accounts and the ledger", () => {
  test("a bank account takes the ledger account whose name has its last four digits", () => {
    ledger.addAccounts([{ code: "1010", name: "First Harbor Checking 4418", kind: AccountKind.Asset }]);

    const account = bankFeeds.upsertAccount({ name: "Business Checking", kind: BankAccountKind.Checking, mask: "4418" });

    const id = ledger.findAccount("1010").id;

    equal(ledgerAccountIdFor(account), id);
    equal(bankFeeds.findAccount(account.id).ledgerAccountId, id);
  });

  test("a bank account no ledger account names gets its own, and keeps it", () => {
    ledger.addAccounts([{ code: "1010", name: "First Harbor Checking 4418", kind: AccountKind.Asset }]);

    const account = bankFeeds.upsertAccount({
      name: "Money Market",
      institution: "First Bank",
      kind: BankAccountKind.Savings,
      mask: "4444",
    });

    const id = ledgerAccountIdFor(account);
    const added = ledger.findAccountById(id);

    equal(ledgerAccountIdFor(account), id);
    equal(added.code, "1011");
    equal(added.name, "First Bank Money Market 4444");
  });

  // The test database holds the chart of accounts from the reference
  // migration, so these tests use masks and codes that chart does not have.
  test("a card gets a liability account", () => {
    const card = bankFeeds.upsertAccount({ name: "Travel Card", kind: BankAccountKind.Card, mask: "7777" });
    const added = ledger.findAccountById(ledgerAccountIdFor(card));

    equal(added.code, "2011");
    equal(added.kind, AccountKind.Liability);
  });

  test("the ledger balance of a card is given in the bank's sign", () => {
    ledger.addAccounts([
      { code: "2990", name: "Travel Card 7777", kind: AccountKind.Liability },
      { code: "6991", name: "Software", kind: AccountKind.Expense },
    ]);

    ledger.post({
      postedOn: "2026-12-01",
      memo: "Software purchase on the card",
      lines: [
        { code: "6991", debitCents: 2500, creditCents: 0 },
        { code: "2990", debitCents: 0, creditCents: 2500 },
      ],
    });

    equal(bankSignedBalance(ledger.findAccount("2990").id, "2026-12-31"), -2500);
  });
});
