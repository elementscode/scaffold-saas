import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/my-issues";
import { requireSignedIn } from "#app/shared/guard";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/* The issues a person submitted. The package's load answers a visitor with
   an empty list, so this page asks for a signed-in user itself. */
export default function route(req: Request, res: Response) {
  requireSignedIn();

  return new html({
    viewer: currentViewer(),
    data: load(req, res),
  });
}
