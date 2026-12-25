import { Job } from "@elements/app";
import * as email from "@elements/email";
import type { ReplyNotificationData } from "@elements/community-discuss/models";
import { MessageKind } from "@elements/email/models";
import ReplyNotificationEmail from "#app/emails/reply-notification";
import { emailOf } from "#app/shared/users";

export interface SendReplyNotificationJobFields {
  /** The person who follows the thread. */
  userId: string;

  /** The id of the reply, which with the user makes the email's key. */
  replyId: string;
  data: ReplyNotificationData;
}

/**
 * Tells one person who follows a thread that somebody replied to it. The
 * onReplied hook schedules one job for each follower inside the
 * transaction that stores the reply.
 */
export class SendReplyNotificationJob extends Job<SendReplyNotificationJobFields> {
  run() {
    const { userId, replyId, data } = this.fields;
    const to = emailOf(userId);

    // A follower who is gone is sent nothing.
    if (to === null) {
      return;
    }

    email.send({
      to,
      subject: data.subject,
      body: new ReplyNotificationEmail({ layout: email.layoutData(), data }),
      kind: MessageKind.Transactional,
      userId,
      idempotencyKey: `reply:${replyId}:${userId}`,
    });
  }
}
