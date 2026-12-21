import type { StoreState } from "@/types/mvp";
import { view } from "./view";

export const atlasTag = "idea-map-import-v1";
type Seed = { branches: string[][][]; themes: Record<string, number[]> };

// The map accepts data only, never executable HTML. Restrict fields that
// also appear as headings or menu attributes inside the isolated renderer.
export function parseSeed(body: string): Seed {
  if (body.length > 500000) throw Error("Import too large");
  const { branches, themes } = JSON.parse(body);
  const safe = (s: unknown) =>
    typeof s === "string" && s.length <= 1000 && !/[<>"&]/.test(s);
  if (
    !Array.isArray(branches) ||
    branches.length !== 12 ||
    !themes ||
    typeof themes !== "object" ||
    Array.isArray(themes)
  )
    throw Error("Invalid layout");
  let count = 0;
  for (const branch of branches) {
    if (
      !Array.isArray(branch) ||
      branch.length !== 4 ||
      !branch.every(
        (g) =>
          Array.isArray(g) && g.length > 0 && g.length <= 11 && g.every(safe),
      ) ||
      branch[0].length !== 4 ||
      !/^([0-9]|1[01])(,([0-9]|1[01]))*$/.test(branch[0][2])
    )
      throw Error("Invalid branch");
    count += branch.slice(1).reduce((n, g) => n + g.length - 1, 0);
  }
  if (Object.keys(themes).length > 150) throw Error("Too many themes");
  for (const [title, ids] of Object.entries(themes)) {
    if (
      !safe(title) ||
      !title ||
      title in Object.prototype ||
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 60 ||
      !ids.every((n) => Number.isInteger(n) && n >= 0 && n < count)
    )
      throw Error("Invalid theme");
  }
  return { branches, themes };
}
export function project(
  captures: StoreState["captures"],
  notes: StoreState["notes"],
) {
  const active = notes.filter((n) => !n.archived);
  const file = active.find((n) => n.tags?.includes(atlasTag));
  let seed: Seed = { branches: [], themes: {} },
    invalid = false;
  if (file) {
    try {
      seed = parseSeed(file.body);
    } catch {
      invalid = true;
    }
  }
  const live = captures.filter(
    (c) =>
      !c.archivedAt &&
      !c.discardedAt &&
      c.processingStatus !== "archived" &&
      c.processingStatus !== "discarded",
  );
  const ids = new Set(live.map((c) => c.id));
  const records = [
    ...live.map((c) => ({
      text: c.workingText?.trim() || c.text,
      at: c.createdAt,
    })),
    ...active
      .filter(
        (n) =>
          !n.tags?.includes(atlasTag) &&
          !n.fromAiText &&
          !(
            n.sourceCaptureId &&
            ids.has(n.sourceCaptureId) &&
            live.some(
              (c) =>
                c.id === n.sourceCaptureId &&
                (c.workingText || c.text).trim() === n.body.trim(),
            )
          ),
      )
      .map((n) => ({
        text: [n.title, n.body].filter(Boolean).join(" — "),
        at: n.createdAt,
      })),
  ]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((o) => o.text);
  const payload = JSON.stringify({ ...seed, records }).replaceAll(
    "<",
    "\\u003c",
  );
  return {
    src: view.replace("REPLACE_PAYLOAD", () => payload),
    loaded: !!file && !invalid,
    invalid,
  };
}
