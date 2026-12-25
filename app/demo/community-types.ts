/*
 * The shape of the demo's community: the people who write in it, the
 * discussions and the support tracker's issues. app/demo/community-content.ts
 * holds the words, and app/demo/community.ts writes them through the
 * packages' own functions.
 *
 * A person is named by a key. The five demo users of app/demo/users.ts have
 * the keys "maren", "theo", "priya" (staff), "ines" (the demo customer) and
 * "camille" (the investor, who writes nothing). Every other key is a
 * member of DEMO_MEMBERS.
 *
 * A time is `daysAgo`: how many days before the moment the demo migration
 * is applied something happened. It may have a fraction, so 2.5 is two
 * and a half days before. A larger number is earlier.
 *
 * A text names an issue as {{issue-key}}, the `key` of a DemoIssue. The
 * writer puts the issue's number there, as #12.
 */

/** A customer who writes in the community. Each becomes a user with no role. */
export interface DemoMember {
  key: string;
  name: string;

  /** An address on the .test domain, which no real person has. */
  email: string;
}

/** A category of the discussions. */
export interface DemoCategory {
  slug: string;
  name: string;
  description: string;
}

/** One reply to a thread, or one answer to a reply. */
export interface DemoReply {
  author: string;
  body: string;
  daysAgo: number;

  /** Answers to this reply. An answer has no answers of its own. */
  answers?: DemoReply[];
}

/** One thread of the discussions, with its replies oldest first. */
export interface DemoThread {
  category: string;
  author: string;
  title: string;

  /** Markdown. */
  body: string;
  daysAgo: number;
  pinned?: boolean;
  locked?: boolean;
  replies: DemoReply[];
}

/** A label of the support tracker. color is one of: neutral, info, success, warning, danger, accent. */
export interface DemoLabel {
  name: string;
  color: string;
  description: string;
}

/** A comment on an issue. */
export interface DemoComment {
  author: string;
  body: string;
  daysAgo: number;
}

/**
 * A change of an issue's status by staff. status is one of: open,
 * inProgress, waitingOnCustomer, resolved, closed. A close has a reason:
 * completed, notPlanned or duplicate.
 */
export interface DemoStatusStep {
  status: string;
  by: string;
  daysAgo: number;
  closeReason?: string;
}

/** One issue of the support tracker. */
export interface DemoIssue {
  key: string;

  /** The key of the person who submitted it. */
  author: string;
  title: string;

  /** Markdown. */
  body: string;
  daysAgo: number;

  /** True for an issue only its submitter and staff read. */
  isPrivate?: boolean;

  /** The names of its labels. */
  labels: string[];

  /** The key of the member of staff it is assigned to. */
  assignee?: string;
  comments: DemoComment[];

  /** The changes of status, oldest first. An issue with none is open. */
  steps: DemoStatusStep[];
}
