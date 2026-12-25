/* Who may open each part of the app. Roles are intersecting sets: a check
   names the roles it requires, and the signed-in user needs every one. */

/** The roles every page of the app requires. */
export const EMPLOYEE = ["employee"];

/** The roles the books, banking, billing and payroll pages require. */
export const FINANCE = ["employee", "finance"];

/** The roles the users page, the email log and the suppressed addresses require. */
export const ADMIN = ["employee", "admin"];

/** The role of an outside investor, who reads the investor reports and nothing of the business application. */
export const INVESTOR = ["investor"];
