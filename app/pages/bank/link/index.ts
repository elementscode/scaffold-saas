import { Request, Response } from "@elements/app";
import config from "#config";
import load from "@elements/bank-feeds-plaid/pages/link";
import { shellFor } from "#app/shared/shell";
import html from "./template";

export default function route(req: Request, res: Response) {
  return new html({
    shell: shellFor(req),
    // The page's title and heading are the name the sidebar gives the page.
    data: { ...load(req, res), title: "Link a Bank" },
    // Plaid links a bank only with both keys. With either one missing the
    // page says so above the list of linked banks.
    plaidConnected: config.bankFeedsPlaid.clientId !== "" && config.bankFeedsPlaid.secret !== "",
  });
}
