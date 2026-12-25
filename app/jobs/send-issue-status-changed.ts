import { Job } from "@elements/app";
import * as email from "@elements/email";
import type { IssueStatusChangedData } from "@elements/community-issues/models";
import { MessageKind } from "@elements/email/models";
import IssueStatusChangedEmail from "#app/emails/issue-status-changed";
import { emailOf } from "#app/shared/users";

export interface SendIssueStatusChangedJobFields {
  data: IssueStatusChangedData;

  /** When the status changed, in milliseconds. One issue can enter the same status twice, and each time is one email. */
  changedAt: number;
}

/**
 * Tells the person who submitted an issue that staff changed its status.
 * The onStatusChanged hook schedules it inside the transaction that changes
 * the status.
 */
export class SendIssueStatusChangedJob extends Job<SendIssueStatusChangedJobFields> {
  run() {
    const { data, changedAt } = this.fields;
    const to = data.to ?? emailOf(data.submitterUserId);

    // A submitter the app has no address for is sent nothing.
    if (to === null) {
      return;
    }

    email.send({
      to,
      subject: data.subject,
      body: new IssueStatusChangedEmail({ layout: email.layoutData(), data }),
      kind: MessageKind.Transactional,
      userId: data.submitterUserId ?? undefined,
      idempotencyKey: `issue-status:${data.number}:${data.status}:${changedAt}`,
    });
  }
}
