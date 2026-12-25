import { Request, Response } from "@elements/app";
import load from "@elements/community-discuss/pages/new-thread";
import { requireSignedIn } from "#app/shared/guard";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

export default function route(req: Request, res: Response) {
  requireSignedIn();

  return new html({
    viewer: currentViewer(),
    data: load(req, res),
  });
}
