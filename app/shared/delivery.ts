import { db } from "@elements/app";
import type { PlanChange } from "@elements/billing";

/*
 * Delivering the product. Billing calls deliverPlan each time a customer's
 * plan starts, changes or stops, whether the change came from Stripe
 * Checkout, the billing portal, a webhook, the test checkout or the
 * account page.
 *
 * This is where an integrating agent puts its own delivery code: create the
 * customer's tenant, issue a license key, turn features on or off. The demo
 * keeps one row for each customer with a running plan, a workspace with the
 * plan's name and seats, and the account page shows it.
 */

/** What a customer's plan has unlocked. */
export interface Workspace {
  userId: string;
  planName: string;
  seats: number;
}

/**
 * Gives a customer what their plan pays for, and takes it away when the
 * plan stops. It runs inside billing's transaction, so a throw here rolls
 * the plan change back.
 *
 * @server
 */
export function deliverPlan(change: PlanChange): void {
  if (!change.current) {
    db.query`
      delete from workspaces
      where userId = ${change.userId}
    `;

    return;
  }

  db.query`
    insert into workspaces (
      userId,
      planName,
      seats
    ) values (
      ${change.userId},
      ${change.current.productName},
      ${change.current.quantity}
    )
    on conflict (userId) do update
    set planName = excluded.planName,
        seats = excluded.seats
  `;
}

/**
 * The workspace a customer's plan has unlocked, or undefined for a customer
 * with no running plan.
 *
 * @server
 */
export function workspaceOf(userId: string): Workspace | undefined {
  return db.query<Workspace>`
    select
      userId,
      planName,
      seats
    from workspaces
    where userId = ${userId}
  `.first();
}
