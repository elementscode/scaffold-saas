import * as auth from "@elements/auth";
import { isStaff } from "./routes";

/*
 * What the packages that have no users table ask the app about a user: an
 * address to write to, a name to show, and who works at the company.
 */

/** A user as a community page shows them: a name, and "Staff" for a person who works at the company. */
export interface Person {
  name: string;
  badge: string | null;
}

/**
 * The email address of a user, or null for an id that is no user.
 *
 * @server
 */
export function emailOf(userId: string | null): string | null {
  if (userId === null) {
    return null;
  }

  return auth.findUser(userId)?.email ?? null;
}

/**
 * The name of a user for a page that says who did something, or "" for a
 * user who is gone. A user who gave no name is shown by their email.
 *
 * @server
 */
export function userName(userId: string): string {
  const user = auth.findUser(userId);

  return user ? user.name || user.email : "";
}

/**
 * A user as the discussions and the support tracker show them, or null for
 * an id that is no user. A customer who gave no name is shown by the part
 * of their email before the @, so no page prints an address.
 *
 * @server
 */
export function personOf(userId: string): Person | null {
  const user = auth.findUser(userId);

  if (!user) {
    return null;
  }

  return {
    name: user.name || user.email.split("@")[0],
    badge: isStaff(user.roles) ? "Staff" : null,
  };
}

/**
 * The people an issue can be assigned to: everyone who works at the
 * company, by name.
 *
 * @server
 */
export function staffUsers(): { id: string; name: string }[] {
  return auth
    .listUsers()
    .filter((user) => isStaff(user.roles))
    .map((user) => ({ id: user.id, name: user.name || user.email }));
}
