import { ValidationError, db } from "@elements/app";
import * as bankFeeds from "@elements/bank-feeds";
import type { BankAccount } from "@elements/bank-feeds";
import { BankAccountKind } from "@elements/bank-feeds/models";
import * as ledger from "@elements/accounting-ledger";
import { localToday, toCents } from "@elements/accounting-ledger/models";
import { requireFinance } from "#app/shared/guard";

/* The equity account an opening balance is posted against. */
const OPENING_EQUITY = "3950";

/** One bank account on the setup page's balances card. */
export interface BalanceRow {
  accountId: string;
  label: string;
  kind: BankAccountKind;
  transactions: number;

  /** The balance the books show for the account now, in whole cents, in the bank's sign. */
  balanceCents: number;

  /** Whether the opening balance has been set. */
  opened: boolean;
}

/* A bank account as "First Harbor Bank Business Checking 4418", without the parts it does not have. */
function bankLabel(account: BankAccount): string {
  return [account.institution, account.name, account.mask].filter((part) => part !== null).join(" ");
}

/** @server */
export function balanceRows(): BalanceRow[] {
  return bankFeeds.accountSummaries().map((summary) => ({
    accountId: summary.account.id,
    label: bankLabel(summary.account),
    kind: summary.account.kind,
    transactions: summary.transactions,
    balanceCents: summary.balanceCents,
    opened: summary.account.openingBalanceOn !== null,
  }));
}

/* The day before a day, as "2024-11-26". */
function dayBefore(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() - 1);

  return date.toISOString().slice(0, 10);
}

/**
 * Sets a bank account's opening balance from the balance the bank shows
 * today. A CSV file has transactions and no balances, so the books start the
 * account at zero. The opening balance is today's balance less every
 * transaction stored for the account, dated the day before the first one.
 * It is saved on the bank account, for reconcile, and posted to the ledger
 * against Opening Balance Equity, in one database transaction. For a card,
 * `todayDollars` is the amount owed.
 *
 * It is an rpc of the app because it writes to two packages, the bank feed
 * and the ledger, which do not know each other.
 *
 * @rpc
 */
export function setBalanceToday(accountId: string, todayDollars: number): BalanceRow[] {
  requireFinance();

  if (!Number.isFinite(todayDollars)) {
    throw new ValidationError("Enter the balance the bank shows today.");
  }

  return db.tx(() => {
    const account = bankFeeds.findAccount(accountId);

    if (account.openingBalanceOn !== null) {
      throw new ValidationError(`${account.name} already has its opening balance. Change the entry in the journal.`);
    }

    if (account.ledgerAccountId === null) {
      throw new ValidationError(`${account.name} has no ledger account yet.`);
    }

    const ledgerAccount = ledger.findAccountById(account.ledgerAccountId);

    const rows = bankFeeds.listTransactions({ accountId, pending: false });
    const netCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
    const firstDay = rows.reduce((first, row) => (row.postedOn < first ? row.postedOn : first), "9999-12-31");
    const openedOn = rows.length > 0 ? dayBefore(firstDay) : localToday();

    // The bank's sign: money in an account is positive, an amount owed on a
    // card is negative.
    const todayCents = account.kind === BankAccountKind.Card ? -toCents(todayDollars) : toCents(todayDollars);
    const openingCents = todayCents - netCents;

    bankFeeds.upsertAccount({
      id: account.id,
      name: account.name,
      kind: account.kind,
      openingBalanceCents: openingCents,
      openingBalanceOn: openedOn,
    });

    // A positive opening balance is a debit to an asset. A negative one, an
    // amount owed, is a credit to the card's liability account.
    ledger.post({
      postedOn: openedOn,
      memo: `Opening balance, ${bankLabel(account)}`,
      source: "opening-balance",
      sourceId: account.id,
      lines: [
        {
          code: ledgerAccount.code,
          debitCents: Math.max(openingCents, 0),
          creditCents: Math.max(-openingCents, 0),
        },
        {
          code: OPENING_EQUITY,
          debitCents: Math.max(-openingCents, 0),
          creditCents: Math.max(openingCents, 0),
        },
      ],
    });

    return balanceRows();
  });
}
