import * as bankFeeds from "@elements/bank-feeds";
import * as ledger from "@elements/accounting-ledger";
import * as payroll from "@elements/payroll";
import type { BankAccount, BankTransaction } from "@elements/bank-feeds";
import { BankAccountKind } from "@elements/bank-feeds/models";
import { AccountKind } from "@elements/accounting-ledger/models";
import { isPayrollDebit } from "./chart";

/* The first unused code from a start, such as 1011 after 1010 is taken. */
function nextCode(start: number, taken: Set<string>): string {
  let code = start;

  while (taken.has(String(code))) {
    code += 1;
  }

  return String(code);
}

/**
 * The id of the ledger account a bank account posts to. A bank account
 * linked through Plaid arrives with none. It takes the ledger account whose
 * name has the bank account's last four digits, such as "First Harbor
 * Checking 4418". When no name has them, a ledger account is added for it:
 * an asset for a checking or savings account, a liability for a card. The
 * choice is saved on the bank account, and the bank account's page can
 * change it.
 *
 * @server
 */
export function ledgerAccountIdFor(account: BankAccount): string {
  // The account passed with a transaction was read before an earlier
  // transaction of the same import saved a choice, so it is read again.
  const saved = bankFeeds.findAccount(account.id).ledgerAccountId;

  if (saved !== null) {
    return saved;
  }

  const accounts = ledger.listAccounts();
  const kind = account.kind === BankAccountKind.Card ? AccountKind.Liability : AccountKind.Asset;
  const mask = account.mask;
  const named = accounts.find((each) => {
    return each.kind === kind && mask !== null && each.name.includes(mask);
  });

  let id = named?.id ?? null;

  if (id === null) {
    const code = nextCode(kind === AccountKind.Asset ? 1011 : 2011, new Set(accounts.map((each) => each.code)));

    ledger.addAccounts([
      {
        code,
        name: [account.institution, account.name, account.mask].filter((part) => part !== null).join(" "),
        kind,
      },
    ]);

    id = ledger.findAccount(code).id;
  }

  bankFeeds.upsertAccount({
    id: account.id,
    name: account.name,
    kind: account.kind,
    ledgerAccountId: id,
  });

  return id;
}

/**
 * A posted bank transaction arrived, from Plaid or a CSV file. It is stored
 * in the ledger as an import: a saved rule posts its journal entry at once,
 * and one no rule matches waits on the review page for an account. A payroll
 * provider's debit is also reported to payroll, which matches it to its pay
 * run. A throw here rolls back the bank transaction, so it is offered again
 * on the next import.
 *
 * @server
 */
export async function importBankTransaction(transaction: BankTransaction, account: BankAccount): Promise<void> {
  const cashAccountId = ledgerAccountIdFor(account);

  ledger.importTransactions(
    [
      {
        source: BANK_SOURCE,
        sourceId: transaction.id,
        postedOn: transaction.postedOn,
        description: transaction.description,
        amountCents: transaction.amountCents,
        cashAccountId,
      },
    ],
    { classify: false },
  );

  if (transaction.amountCents < 0 && isPayrollDebit(transaction.description)) {
    await payroll.reportDebit({
      externalId: transaction.id,
      postedOn: transaction.postedOn,
      amountCents: -transaction.amountCents,
      description: transaction.description,
    });
  }
}

/* The source the ledger knows a bank transaction's import by. Its sourceId is the bank transaction's id. */
const BANK_SOURCE = "bank";

/**
 * The bank changed the date, the description or the amount of a
 * transaction it reported before. The ledger corrects the import: one that
 * waits on the review page takes the new values, and one that is posted is
 * reversed and posted again with the new amount. It runs inside
 * bank-feeds' transaction, so a change the books cannot take is not stored.
 *
 * @server
 */
export function correctBankTransaction(transaction: BankTransaction): void {
  ledger.correctImport(BANK_SOURCE, transaction.id, {
    postedOn: transaction.postedOn,
    description: transaction.description,
    amountCents: transaction.amountCents,
  });
}

/**
 * The bank took back a transaction it reported before. The ledger withdraws
 * the import, and reverses its journal entry when it was posted.
 *
 * @server
 */
export function withdrawBankTransaction(transaction: BankTransaction): void {
  ledger.withdrawImport(BANK_SOURCE, transaction.id);
}

/**
 * The ledger's balance for a bank account's ledger account at the end of a
 * day, in the bank's sign. The ledger reports a card as a positive amount
 * owed, and the bank reports the same card as a negative balance.
 *
 * @server
 */
export function bankSignedBalance(ledgerAccountId: string, asOf: string): number {
  const account = ledger.findAccountById(ledgerAccountId);
  const cents = ledger.ledgerBalance(account.code, asOf);

  if (account.kind === AccountKind.Liability) {
    return -cents;
  }

  return cents;
}

/**
 * The ledger accounts a bank account can be set to, for the select on the
 * bank account's page: each account's id with its code and name.
 *
 * @server
 */
export function ledgerAccountOptions(): { id: string; label: string }[] {
  return ledger.listAccounts().map((account) => {
    return { id: account.id, label: `${account.code} ${account.name}` };
  });
}
