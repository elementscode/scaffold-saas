import { getAppUrl } from "@elements/app";
import * as communityIssues from "@elements/community-issues";
import type { Issue } from "@elements/community-issues/models";

/*
 * The support tracker has two homes. Customers read and submit issues at
 * /support, in the frame of the customer site. Staff triage the same issues
 * at /b/support, in the frame of the business application. Both show the
 * package's pages, and each wrapper template says where its links go.
 */

/**
 * The full address of an issue's page on the customer site, which is the
 * route /support/:number of index.ts. The two emails about an issue link to
 * it, and the JSON API answers a new issue with it. An issue whose submitter
 * has no account gets its tracking key in the address when the app sets a
 * tracking secret.
 *
 * @server
 */
export function issueUrl(issue: Issue): string {
  return `${getAppUrl()}/support/${issue.number}${communityIssues.trackingQuery(issue)}`;
}
