import { Job, getAppUrl } from "@elements/app";
import * as email from "@elements/email";
import { MessageKind } from "@elements/email/models";
import type { ReportPublishedData } from "@elements/investor-reports/models";
import ReportPublishedEmail from "#app/emails/report-published";
import { investorUsers } from "#app/shared/investors/users";
import { emailOf } from "#app/shared/users";

/**
 * Tells every investor that a quarterly report was published, with the
 * link to it. The onPublished hook schedules it inside the transaction that
 * publishes the report. Each investor gets an email of their own, so each
 * is a row of the email log.
 */
export class SendReportPublishedJob extends Job<ReportPublishedData> {
  run() {
    const data = this.fields;

    // An investor reads the report at the route /investors/reports/:id.
    const url = `${getAppUrl()}/investors/reports/${data.reportId}`;

    for (const investor of investorUsers()) {
      const to = emailOf(investor.id);

      // An investor who is gone is sent nothing.
      if (to === null) {
        continue;
      }

      email.send({
        to,
        subject: data.subject,
        body: new ReportPublishedEmail({ layout: email.layoutData(), data, url }),
        kind: MessageKind.Transactional,
        userId: investor.id,
        idempotencyKey: `report-published:${data.reportId}:${investor.id}`,
      });
    }
  }
}
