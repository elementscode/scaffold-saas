import { db } from "@elements/app";
import * as auth from "@elements/auth";
import * as communityDiscuss from "@elements/community-discuss";
import { ReactionKind } from "@elements/community-discuss/models";
import * as communityIssues from "@elements/community-issues";
import { CloseReason, IssueStatus, IssueVisibility, LabelColor } from "@elements/community-issues/models";
import { DEMO_CATEGORIES, DEMO_ISSUES, DEMO_LABELS, DEMO_MEMBERS, DEMO_THREADS } from "./community-content";
import type { DemoComment, DemoIssue, DemoReply, DemoStatusStep, DemoThread } from "./community-types";
import { DEMO_CUSTOMER_EMAIL } from "./users";

/*
 * Writes the demo's community: the customers who post, the discussions and
 * the support tracker's issues of app/demo/community-content.ts. Every row
 * is written through the packages' own functions, so a thread that names
 * an issue records the mention on the issue as a live post does.
 *
 * The packages date a row the moment it is written. The demo's posts
 * happened over the last year, so after each row is written its dates are
 * set to the time its `daysAgo` gives. Only dates are changed that way.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/* The staff of the demo by the key the content names them with. */
const STAFF_EMAILS: Record<string, string> = {
  maren: "maren@saas.test",
  theo: "theo@saas.test",
  priya: "priya@saas.test",
};

/**
 * Adds the categories of the discussions and the labels of the support
 * tracker when there are none. app/demo/generate.ts calls it on an empty
 * database and saves the rows in the reference migration, so every
 * environment starts with them.
 *
 * @server
 */
export function ensureCommunity(): void {
  if (communityDiscuss.listCategories(true).length === 0) {
    // A loop and not forEach: the build waits for a database call in a loop.
    for (let position = 0; position < DEMO_CATEGORIES.length; position++) {
      communityDiscuss.recordCategory({ ...DEMO_CATEGORIES[position], position });
    }
  }

  if (communityIssues.listLabels().length === 0) {
    for (const label of DEMO_LABELS) {
      communityIssues.saveLabel({ ...label, color: label.color as LabelColor });
    }
  }
}

/* The id of the user with an email, who must exist. */
function userIdOf(email: string): string {
  const user = auth.findUserByEmail(email);

  if (!user) {
    throw new Error(`The demo user ${email} does not exist. Call ensureDemoUsers() first.`);
  }

  return user.id;
}

/* Creates the customers who post, and returns every writer's user id by key. */
function writePeople(): Map<string, string> {
  const people = new Map<string, string>();

  for (const [key, email] of Object.entries(STAFF_EMAILS)) {
    people.set(key, userIdOf(email));
  }

  people.set("ines", userIdOf(DEMO_CUSTOMER_EMAIL));

  for (const member of DEMO_MEMBERS) {
    const user = auth.createUser({ email: member.email, name: member.name, roles: [] });

    people.set(member.key, user.id);
  }

  return people;
}

/* What the writer knows while it writes: who is who, each issue's number, and the two ends of time. */
interface Written {
  people: Map<string, string>;
  issueNumbers: Map<string, number>;

  /* The demo's last moment. A row's time is this minus its daysAgo. */
  end: Date;

  /* When the writing began. A row dated at or after it has not been given its own time yet. */
  began: Date;
}

function personId(written: Written, key: string): string {
  const id = written.people.get(key);

  if (id === undefined) {
    throw new Error(`The demo community names "${key}", who is not a demo user or a member.`);
  }

  return id;
}

function timeOf(written: Written, daysAgo: number): Date {
  return new Date(written.end.getTime() - daysAgo * DAY_MS);
}

/* A text with each {{issue-key}} written as the issue's number, such as #12. */
function withNumbers(written: Written, text: string): string {
  return text.replace(/\{\{([a-z0-9-]+)\}\}/g, (whole, key: string) => {
    const number = written.issueNumbers.get(key);

    if (number === undefined) {
      throw new Error(`The demo community mentions the issue "${key}", which was not written before the mention.`);
    }

    return `#${number}`;
  });
}

/* Dates the events of an issue that were written just now. */
function dateNewEvents(written: Written, issueId: string, time: Date): void {
  db.query`
    update communityIssues.events
    set createdAt = ${time}
    where issueId = ${issueId}
      and createdAt >= ${written.began}
  `;
}

function writeComment(written: Written, issue: communityIssues.Issue, comment: DemoComment, staff: boolean): void {
  const viewer = { userId: personId(written, comment.author), staff };
  const stored = communityIssues.commentOn(issue.number, withNumbers(written, comment.body), viewer);
  const time = timeOf(written, comment.daysAgo);

  db.query`
    update communityIssues.comments
    set createdAt = ${time}
    where id = ${stored.id}
  `;

  // A comment by the submitter on an issue that waits for them reopens it,
  // which is an event of that moment.
  dateNewEvents(written, issue.id, time);
}

function writeStep(written: Written, issue: communityIssues.Issue, step: DemoStatusStep): void {
  const viewer = { userId: personId(written, step.by), staff: true };
  const reason = step.closeReason === undefined ? undefined : (step.closeReason as CloseReason);
  const time = timeOf(written, step.daysAgo);

  communityIssues.setStatus(issue.number, step.status as IssueStatus, viewer, reason);
  dateNewEvents(written, issue.id, time);

  db.query`
    update communityIssues.issues
    set closedAt = ${time}
    where id = ${issue.id}
      and closedAt is not null
  `;
}

/*
 * One issue: it is submitted, staff label and assign it two hours later,
 * and then its comments and its changes of status happen in the order of
 * their times.
 */
function writeIssue(written: Written, labelIds: Map<string, string>, planned: DemoIssue): void {
  const submitted = timeOf(written, planned.daysAgo);
  const triager = { userId: personId(written, planned.assignee ?? "priya"), staff: true };

  const issue = communityIssues.openIssue({
    title: planned.title,
    body: withNumbers(written, planned.body),
    submitterUserId: personId(written, planned.author),
    visibility: planned.isPrivate ? IssueVisibility.Private : IssueVisibility.Public,
  });

  written.issueNumbers.set(planned.key, issue.number);

  db.query`
    update communityIssues.issues
    set createdAt = ${submitted}
    where id = ${issue.id}
  `;

  const labels = planned.labels.map((name) => {
    const id = labelIds.get(name);

    if (id === undefined) {
      throw new Error(`The demo issue "${planned.key}" has the label "${name}", which is not a demo label.`);
    }

    return id;
  });

  communityIssues.setLabels(issue.number, labels, triager);

  if (planned.assignee !== undefined) {
    communityIssues.assign(issue.number, triager.userId, triager);
  }

  dateNewEvents(written, issue.id, new Date(submitted.getTime() + 2 * 60 * 60 * 1000));

  const comments = planned.comments.map((comment) => ({ daysAgo: comment.daysAgo, comment, step: null }));
  const steps = planned.steps.map((step) => ({ daysAgo: step.daysAgo, comment: null, step }));
  const happenings = [...comments, ...steps].sort((a, b) => b.daysAgo - a.daysAgo);

  for (const happening of happenings) {
    if (happening.comment !== null) {
      writeComment(written, issue, happening.comment, happening.comment.author in STAFF_EMAILS);
    }

    if (happening.step !== null) {
      writeStep(written, issue, happening.step);
    }
  }
}

function writeReply(written: Written, threadId: string, parentReplyId: string | null, planned: DemoReply): void {
  const time = timeOf(written, planned.daysAgo);

  const reply = communityDiscuss.recordReply({
    threadId,
    parentReplyId,
    authorUserId: personId(written, planned.author),
    body: withNumbers(written, planned.body),
  });

  db.query`
    update communityDiscuss.replies
    set createdAt = ${time}
    where id = ${reply.id}
  `;

  // A reply that names an issue recorded the mention on the issue just now.
  db.query`
    update communityIssues.events
    set createdAt = ${time}
    where createdAt >= ${written.began}
  `;

  for (const answer of planned.answers ?? []) {
    writeReply(written, threadId, reply.id, answer);
  }
}

/* One thread with its replies. Two other members give it a thumbs up. */
function writeThread(written: Written, categoryIds: Map<string, string>, planned: DemoThread, index: number): void {
  const categoryId = categoryIds.get(planned.category);

  if (categoryId === undefined) {
    throw new Error(`The demo thread "${planned.title}" is in "${planned.category}", which is not a demo category.`);
  }

  const started = timeOf(written, planned.daysAgo);
  const authorUserId = personId(written, planned.author);

  const thread = communityDiscuss.recordThread({
    categoryId,
    authorUserId,
    title: planned.title,
    body: withNumbers(written, planned.body),
  });

  db.query`
    update communityDiscuss.threads
    set createdAt = ${started}
    where id = ${thread.id}
  `;

  db.query`
    update communityIssues.events
    set createdAt = ${started}
    where createdAt >= ${written.began}
  `;

  for (const reply of planned.replies) {
    writeReply(written, thread.id, null, reply);
  }

  const fans = [DEMO_MEMBERS[index % DEMO_MEMBERS.length], DEMO_MEMBERS[(index * 3 + 1) % DEMO_MEMBERS.length]];

  for (const member of fans) {
    const userId = personId(written, member.key);

    if (userId !== authorUserId) {
      communityDiscuss.toggleReaction(thread.id, null, userId, ReactionKind.ThumbsUp);
    }
  }

  if (planned.pinned) {
    communityDiscuss.setPinned(thread.id, true);
  }

  if (planned.locked) {
    communityDiscuss.setLocked(thread.id, true);
  }
}

/* Every thread and issue was last active when its newest reply, comment or event happened. */
function dateLastActivity(): void {
  db.query`
    update communityDiscuss.threads t
    set lastActivityAt = greatest(
      t.createdAt,
      (
        select max(r.createdAt)
        from communityDiscuss.replies r
        where r.threadId = t.id
      )
    )
  `;

  db.query`
    update communityIssues.issues i
    set lastActivityAt = greatest(
      i.createdAt,
      (
        select max(c.createdAt)
        from communityIssues.comments c
        where c.issueId = i.id
      ),
      (
        select max(e.createdAt)
        from communityIssues.events e
        where e.issueId = i.id
      )
    )
  `;
}

/**
 * Writes the demo's community as it stood at a moment: each post is dated
 * its `daysAgo` before `end`. The moment must be in the past, because a
 * row dated after the writing began counts as not dated yet. The
 * migration dates each post the same length of time before the moment it
 * is applied.
 *
 * It expects the categories and labels of ensureCommunity(), the demo
 * users of ensureDemoUsers(), and a support tracker with no issue, so the
 * first issue is number 1. All of it is one database transaction.
 *
 * The issues are written first, oldest first, so their numbers follow
 * their dates and a thread can name one.
 *
 * @server
 */
export function writeDemoCommunity(end: Date): void {
  const began = new Date(Date.now() - 60 * 1000);

  if (end.getTime() >= began.getTime()) {
    throw new Error("The demo community is written as of a moment in the past.");
  }

  db.tx(() => {
    const written: Written = {
      people: writePeople(),
      issueNumbers: new Map(),
      end,
      began,
    };

    const labelIds = new Map(communityIssues.listLabels().map((label) => [label.name, label.id]));
    const categoryIds = new Map(communityDiscuss.listCategories(true).map((category) => [category.slug, category.id]));

    for (const issue of DEMO_ISSUES) {
      writeIssue(written, labelIds, issue);
    }

    for (let index = 0; index < DEMO_THREADS.length; index++) {
      writeThread(written, categoryIds, DEMO_THREADS[index], index);
    }

    dateLastActivity();
  });
}
