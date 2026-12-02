import { cacheLife } from "next/cache";

/**
 * The point a Google Maps link stands for.
 *
 * The panel takes any Google Maps link, and the one people copy from the Maps
 * app is a short one (maps.app.goo.gl/...). A short link cannot be put in a
 * map frame: Google refuses to be framed from that address, and it carries no
 * coordinates of its own. So the link is followed once, server side, and the
 * place it lands on is read out of the address it ends at. The answer is kept
 * for days, so a visit does not wait on Google.
 *
 * Returns "lat,lng", or null when there is no link or it cannot be read; the
 * map then falls back to searching for the address.
 */
export async function mapPlace(mapUrl: string | undefined): Promise<string | null> {
  "use cache";
  cacheLife("days");
  if (!mapUrl) return null;

  const fromLink = coordinatesIn(mapUrl);
  if (fromLink) return fromLink;

  try {
    const response = await fetch(mapUrl, { redirect: "follow", signal: AbortSignal.timeout(5000) });
    return coordinatesIn(response.url);
  } catch {
    return null;
  }
}

/** The patterns Google uses for a point, most exact first. */
const PATTERNS = [
  /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
  /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  /(?:\/search\/|\/place\/|[?&]q=|[?&]ll=|[?&]daddr=)(-?\d+(?:\.\d+)?),\s*\+?(-?\d+(?:\.\d+)?)/,
];

function coordinatesIn(url: string): string | null {
  for (const pattern of PATTERNS) {
    const found = pattern.exec(url);
    if (found) return `${found[1]},${found[2]}`;
  }
  return null;
}
