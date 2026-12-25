import * as auth from "@elements/auth";
import { replyFragment } from "@elements/community-discuss/models";
import type { Reference, ReferenceSource } from "@elements/community-discuss/models";
import * as communityIssues from "@elements/community-issues";
import type { Viewer } from "@elements/community-issues/models";
import { isStaff } from "./routes";

/*
 * What connects the discussions to the support tracker. Neither package
 * imports the other. A post that says #12 shows issue 12 as a link with
 * its title and status, and issue 12's timeline says which thread
 * mentioned it.
 */

/**
 * The current session as the support tracker's functions take it: the
 * user, and whether they work at the company and so read every issue.
 *
 * @server
 */
export function issuesViewer(): Viewer {
  const user = auth.currentUser();

  return { userId: user?.id ?? null, staff: user ? isStaff(user.roles) : false };
}

/**
 * The issues a post names as #12, for the person who is looking. A private
 * issue the person cannot read is left out, so its title is never shown.
 * The references hook of the discussions.
 *
 * @server
 */
export function issueReferences(text: string): Reference[] {
  const found: Reference[] = [];

  for (const match of text.matchAll(/#(\d+)/g)) {
    const reference = communityIssues.referenceFor(Number(match[1]), issuesViewer());

    // The link leads to the issue's page on the customer site, the route
    // /support/:number, which every reader of a thread can open.
    if (reference !== null) {
      found.push({
        token: reference.token,
        url: `/support/${reference.number}`,
        title: reference.title,
        state: reference.state,
        variant: reference.variant,
      });
    }
  }

  return found;
}

/**
 * Records on an issue's timeline that a post mentioned it, with a link to
 * the post: the thread's page, the route /community/threads/:id, at the
 * reply when a reply mentioned it. The onReferenced hook of the discussions.
 *
 * @server
 */
export function noteIssueMention(reference: Reference, from: ReferenceSource): void {
  const reply = from.replyId === null ? "" : replyFragment(from.replyId);

  communityIssues.noteMention(Number(reference.token.slice(1)), {
    title: from.title,
    url: `/community/threads/${from.threadId}${reply}`,
    byUserId: from.byUserId,
  });
}
