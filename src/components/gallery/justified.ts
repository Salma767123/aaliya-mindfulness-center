/**
 * Layout for the photo wall: photographs of any proportion set in rows that
 * each fill the full width, with nothing cropped away and no gap at the end.
 *
 * A row is as wide as the page, so its height follows from the pictures in it:
 * the wider their proportions add up to, the lower the row. Rows are therefore
 * chosen so that those totals come out as even as they can, which keeps every
 * row close to the same height.
 *
 * Each row is then split the same way into two or three groups. On a wide screen
 * the groups sit side by side as one row; on a phone each group is a row of its own.
 * Nothing here needs the width of the screen, so the server can draw the wall.
 */

/** Width divided by height, held within what a row can carry: a panorama or a very tall picture is trimmed to fit. */
export function ratioOf(image: { width: number; height: number }): number {
  const ratio = image.width > 0 && image.height > 0 ? image.width / image.height : 1.5;
  return Math.min(2.2, Math.max(0.6, ratio));
}

/** Cuts a run of weights into `parts` consecutive groups whose totals are as even as possible. Returns the size of each group. */
function evenSplit(weights: number[], parts: number): number[] {
  const count = weights.length;
  const groups = Math.min(parts, count);
  if (groups <= 1) return count ? [count] : [];

  const prefix = [0];
  for (const weight of weights) prefix.push(prefix[prefix.length - 1] + weight);
  const average = prefix[count] / groups;

  // cost[i][j]: the least unevenness when the first i weights make j groups
  const cost = Array.from({ length: count + 1 }, () => new Array<number>(groups + 1).fill(Infinity));
  const cut = Array.from({ length: count + 1 }, () => new Array<number>(groups + 1).fill(0));
  cost[0][0] = 0;
  for (let j = 1; j <= groups; j++) {
    for (let i = j; i <= count; i++) {
      for (let from = j - 1; from < i; from++) {
        const total = cost[from][j - 1] + (prefix[i] - prefix[from] - average) ** 2;
        if (total < cost[i][j]) {
          cost[i][j] = total;
          cut[i][j] = from;
        }
      }
    }
  }

  const sizes: number[] = [];
  let end = count;
  for (let j = groups; j >= 1; j--) {
    const start = cut[end][j];
    sizes.unshift(end - start);
    end = start;
  }
  return sizes;
}

function chunk<T>(items: T[], sizes: number[]): T[][] {
  const out: T[][] = [];
  let at = 0;
  for (const size of sizes) {
    out.push(items.slice(at, at + size));
    at += size;
  }
  return out;
}

export type WallGroup<T> = {
  items: Array<{ item: T; ratio: number }>;
  /** The proportions of the group's pictures, added up. */
  ratio: number;
  /** How much of the width the group may take when it stands alone, as a fraction. Below 1 only when it holds very little. */
  span: number;
};

export type WallRow<T> = { groups: WallGroup<T>[]; ratio: number; span: number };

/** What a full row's proportions add up to: about four or five pictures across a wide screen, two on a phone. */
const WIDE = 4.6;
const NARROW = 2.1;
/** A row with too little in it is kept from growing past this many times the usual height. */
const TALLEST = 1.5;

export function layoutWall<T>(items: T[], ratio: (item: T) => number): WallRow<T>[] {
  const sized = items.map((item) => ({ item, ratio: ratio(item) }));
  const sum = (list: Array<{ ratio: number }>) => list.reduce((total, entry) => total + entry.ratio, 0);

  const rows = chunk(sized, evenSplit(sized.map((entry) => entry.ratio), Math.max(1, Math.round(sum(sized) / WIDE))));
  return rows.map((row) => {
    const total = sum(row);
    const groups = chunk(row, evenSplit(row.map((entry) => entry.ratio), Math.max(1, Math.round(total / NARROW)))).map((group) => {
      const groupTotal = sum(group);
      return { items: group, ratio: groupTotal, span: Math.min(1, (groupTotal * TALLEST) / NARROW) };
    });
    return { groups, ratio: total, span: Math.min(1, (total * TALLEST) / WIDE) };
  });
}

/**
 * Where each "show more" step ends. Photographs are shown twelve at a time, and
 * a short remainder joins the step before it, so the last rows are never thin.
 */
export function pageEnds(total: number, step = 12, tolerance = 16): number[] {
  const ends: number[] = [];
  let at = 0;
  while (at < total) {
    const left = total - at;
    at += left <= tolerance ? left : step;
    ends.push(at);
  }
  return ends;
}
