import { Request, Response, db, test, equal, throws, session } from "@elements/app";
import * as auth from "@elements/auth";
import * as authPassword from "@elements/auth-password";
import config from "#config";
import signInPage from "#app/pages/sign-in";
import { requireEmployee } from "#app/shared/guard";
import { isPublic } from "#app/shared/routes";

/*
 * The owner's account, on a database with no user, which is what a deploy
 * starts with: the demo users are rows of a development migration. A test
 * that needs no user removes them first, and the test's changes are undone
 * when it ends. Only a sign up that sends the app's setup secret is the
 * owner, which the sign-up page reads from /signup#setup=<secret>.
 */

const OWNER_ROLES = ["admin", "employee", "finance"];
const SETUP = config.authPassword.ownerSetupSecret;
const PASSWORD = "correct horse battery staple";

function asOnANewMachine(): void {
  db.query`delete from auth.users`;
}

function rolesOf(email: string): string[] {
  return [...(auth.findUserByEmail(email)?.roles ?? [])].sort();
}

/* A request for the sign-in page from a person who is not signed in. */
function openSignIn(): void {
  const request = { url: "/signin", headers: {}, params: {}, query: {} } as unknown as Request;

  signInPage(request, {} as Response);
}

test("sign up", () => {
  test("the page is open to a person who is not signed in, and sign up is open", () => {
    equal(isPublic("/signup"), true);
    equal(config.authPassword.signUp, "open");
    equal(authPassword.canSignUp(), true);
  });

  test("with no user, the account that sends the setup secret is the owner and the next is a customer with no role", () => {
    asOnANewMachine();

    equal(auth.hasUsers(), false);

    const first = authPassword.signUp({ email: "first@company.test", name: "", password: PASSWORD, setup: SETUP });
    const second = authPassword.signUp({ email: "second@visitor.test", name: "", password: PASSWORD });

    equal([...first.roles].sort(), OWNER_ROLES);
    equal(rolesOf("first@company.test"), OWNER_ROLES);
    equal(second.roles, []);
    equal(rolesOf("second@visitor.test"), []);
  });

  test("a stranger who signs up first on an empty database gets no role, with no secret, a wrong one or an empty one", () => {
    asOnANewMachine();

    const none = authPassword.signUp({ email: "none@visitor.test", name: "", password: PASSWORD });

    equal(none.roles, []);

    asOnANewMachine();

    const wrong = authPassword.signUp({ email: "wrong@visitor.test", name: "", password: PASSWORD, setup: `${SETUP}x` });

    equal(wrong.roles, []);

    asOnANewMachine();

    const empty = authPassword.submitSignUp({ email: "empty@visitor.test", name: "", password: PASSWORD, setup: "" });

    equal(empty.signedIn, true);
    equal(auth.currentUser()?.roles, []);
    equal(rolesOf("empty@visitor.test"), []);
    equal((throws(() => requireEmployee()) as Error & { statusCode?: number }).statusCode, 403);
  });

  test("the owner with the secret becomes the owner after strangers signed up, and the secret makes no second owner", () => {
    asOnANewMachine();

    authPassword.signUp({ email: "one@visitor.test", name: "", password: PASSWORD });
    authPassword.signUp({ email: "two@visitor.test", name: "", password: PASSWORD });

    const owner = authPassword.signUp({ email: "owner@company.test", name: "", password: PASSWORD, setup: SETUP });
    const again = authPassword.signUp({ email: "again@visitor.test", name: "", password: PASSWORD, setup: SETUP });

    equal([...owner.roles].sort(), OWNER_ROLES);
    equal(again.roles, []);
    equal(rolesOf("one@visitor.test"), []);
    equal(rolesOf("two@visitor.test"), []);
  });

  test("while an owner exists, however that user was added, the secret gives a new account no role", () => {
    asOnANewMachine();
    auth.createUser({ email: "owner@company.test", name: "Owner", roles: OWNER_ROLES });

    const late = authPassword.signUp({ email: "late@visitor.test", name: "", password: PASSWORD, setup: SETUP });

    equal(late.roles, []);
  });

  test("the first account signs in with its password and opens the business application", () => {
    asOnANewMachine();

    authPassword.signUp({ email: "first@company.test", name: "", password: PASSWORD, setup: SETUP });

    const result = authPassword.submitSignIn({ email: "first@company.test", password: PASSWORD });

    equal(result.signedIn, true);
    equal([...(auth.currentUser()?.roles ?? [])].sort(), OWNER_ROLES);
    requireEmployee();
  });

  test("an account made while the app has users holds no role, whatever its email, and its session is refused the business application", () => {
    auth.createUser({ email: "someone@company.test", name: "Someone", roles: [] });

    equal(auth.hasUsers(), true);

    const result = authPassword.submitSignUp({ email: "owner@company.test", name: "", password: PASSWORD });

    equal(result.signedIn, true);
    equal(session.isLoggedIn(), true);
    equal(auth.currentUser()?.roles, []);
    equal(rolesOf("owner@company.test"), []);

    const refused = throws(() => requireEmployee()) as Error & { statusCode?: number };

    equal(refused.statusCode, 403);
  });

  test("opening the sign-in page gives no account a role and changes no password", () => {
    const visitor = authPassword.signUp({ email: "owner@company.test", name: "", password: PASSWORD });
    const before = auth.listUsers().map((user) => `${user.email}:${[...user.roles].sort().join(",")}`).sort();

    openSignIn();
    openSignIn();

    const after = auth.listUsers().map((user) => `${user.email}:${[...user.roles].sort().join(",")}`).sort();

    equal(after, before);
    equal(rolesOf("owner@company.test"), []);
    equal(authPassword.verifyPassword("owner@company.test", PASSWORD)?.id, visitor.id);

    auth.signIn(visitor.id);

    equal(auth.currentUser()?.roles, []);
  });
});
