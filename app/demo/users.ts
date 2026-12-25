import * as auth from "@elements/auth";
import * as authPassword from "@elements/auth-password";

/*
 * The demo users. The sign-in page lists them on a card, and one click
 * signs in as one. Their rows come from the development migration that
 * app/demo/generate.ts writes. To change who the demo users are, edit this
 * list and regenerate that migration.
 *
 * Roles are sets a user must hold in full: every page of the business
 * application needs "employee", the books, bank, billing and payroll pages
 * also need "finance", and the users page also needs "admin". The fourth demo
 * user holds no role: she is a customer, and app/demo/data.ts gives her one
 * of the company's customers with a running plan. The fifth is an outside
 * investor at a fund: she holds the "investor" role alone, which opens the
 * investor reports and nothing of the business application.
 */

/** One demo user and what the card says about them. */
export interface DemoUser {
  name: string;
  email: string;
  roles: string[];

  /** The word on the card's badge, such as "Owner". */
  label: string;
}

/** The email of the demo user who is a customer. */
export const DEMO_CUSTOMER_EMAIL = "ines@northgate-machine.test";

/** The email of the demo user who is an investor. */
export const DEMO_INVESTOR_EMAIL = "camille@fernhollow-capital.test";

/** Every demo user signs in with this password. */
export const DEMO_PASSWORD = "demo-password";

export const DEMO_USERS: DemoUser[] = [
  {
    name: "Maren Calloway",
    email: "maren@saas.test",
    roles: ["employee", "finance", "admin"],
    label: "Owner",
  },
  {
    name: "Theo Lindqvist",
    email: "theo@saas.test",
    roles: ["employee", "finance"],
    label: "Finance",
  },
  {
    name: "Priya Raman",
    email: "priya@saas.test",
    roles: ["employee"],
    label: "Employee",
  },
  {
    name: "Ines Okafor",
    email: DEMO_CUSTOMER_EMAIL,
    roles: [],
    label: "Customer",
  },
  {
    name: "Camille Navarro",
    email: DEMO_INVESTOR_EMAIL,
    roles: ["investor"],
    label: "Investor",
  },
];

/** What the sign-in page draws of the demo: the users of its card and their password. */
export interface DemoCard {
  users: DemoUser[];

  /** "" when the card is not drawn. */
  password: string;
}

/**
 * The demo card of the sign-in page. It has the demo users and their
 * password only when the app runs as a demo (`demo.enabled` of config.jsoc)
 * on a machine that is not a deploy machine (`isDeployMachine()`). Anywhere
 * else it has no user and no password, so the page a deployed app sends
 * holds no demo name, email or password.
 */
export function demoCard(enabled: boolean, deployMachine: boolean): DemoCard {
  if (!enabled || deployMachine) {
    return { users: [], password: "" };
  }

  return { users: DEMO_USERS, password: DEMO_PASSWORD };
}

/**
 * Creates each demo user that does not exist yet, with the demo password.
 * app/demo/generate.ts calls it before it saves the rows as a migration.
 *
 * @server
 */
export function ensureDemoUsers(): void {
  for (const demo of DEMO_USERS) {
    if (!auth.findUserByEmail(demo.email)) {
      const user = auth.createUser({ email: demo.email, name: demo.name, roles: demo.roles });

      authPassword.setPassword(user.id, DEMO_PASSWORD);
    }
  }
}
