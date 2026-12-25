import * as auth from "@elements/auth";
import { hasEveryRole } from "@elements/auth/models";
import type { HolderUser } from "@elements/investor-reports/models";
import { INVESTOR } from "#app/shared/access";

/**
 * The users a holder of the cap table can be linked to: everyone with the
 * investor role, by name. The users hook of the investor reports.
 *
 * @server
 */
export function investorUsers(): HolderUser[] {
  return auth
    .listUsers()
    .filter((user) => hasEveryRole(user.roles, INVESTOR))
    .map((user) => ({ id: user.id, name: user.name || user.email }));
}
