import { Job } from "@elements/app";
import * as email from "@elements/email";
import type { IssueReceivedData } from "@elements/community-issues/models";
import { MessageKind } from "@elements/email/models";
import IssueReceivedEmail from "#app/emails/issue-received";
import { emailOf } from "#app/shared/users";

/**
 * Tells the person who submitted an issue that the support tracker has it,
 * with the link to its page. The onOpened hook schedules it inside the
 * transaction that stores the issue, so the email is sent only for an issue
 * that was stored.
 */
export class SendIssueReceivedJob extends Job<IssueReceivedData> {
  run() {
    const data = this.fields;
    const to = data.to ?? emailOf(data.submitterUserId);

    // A submitter the app has no address for is sent nothing.
    if (to === null) {
      return;
    }

    email.send({
      to,
      subject: data.subject,
      body: new IssueReceivedEmail({ layout: email.layoutData(), data }),
      kind: MessageKind.Transactional,
      userId: data.submitterUserId ?? undefined,
      idempotencyKey: `issue-received:${data.number}`,
    });
  }
}
