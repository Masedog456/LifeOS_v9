"use client";
import { useMemo, useState } from "react";
import { addCapture, createNote, useStore } from "@/lib/mvpStore";
import { atlasTag, parseSeed, project } from "./model";

export default function IdeaAtlas() {
  const { captures, notes } = useStore();
  const map = useMemo(() => project(captures, notes), [captures, notes]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [file, setFile] = useState("");
  return (
    <main className="mx-auto max-w-screen-2xl p-3">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) {
            addCapture(draft.trim());
            setDraft("");
          }
        }}
      >
        <input
          aria-label="New idea"
          className="min-w-0 flex-1 rounded border p-2"
          maxLength={8000}
          placeholder="Capture an idea…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="rounded border px-3"
        >
          Save idea
        </button>
      </form>
      <details className="my-2 text-sm">
        <summary>
          {map.loaded
            ? "Map imported · Active captures and notes"
            : "About this map · Import private map"}
        </summary>
        <p>
          Shows active captures and human notes in this LifeOS store, across
          topics. Exact repeats share a node. Matches use words and synonyms on
          this device. Saving uses normal LifeOS storage and sync settings.
        </p>
        {!map.loaded && (
          <>
            <p>
              Optional one-time import. Your JSON will be kept as a regular
              LifeOS note and may sync or appear in search and backups. Archive
              the import note to remove it from this map.
            </p>
            <input
              type="file"
              accept=".json"
              aria-label="Choose private map JSON"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                setFile("");
                setError("");
                if (!f) return;
                try {
                  if (f.size > 500000) throw Error();
                  const data = parseSeed(await f.text());
                  setFile(JSON.stringify(data));
                } catch {
                  setError(
                    "Unable to read this map. Choose a valid atlas JSON file.",
                  );
                }
              }}
            />
            <button
              type="button"
              disabled={!file}
              className="rounded border p-2"
              onClick={() => {
                if (file) {
                  createNote({
                    title: "Idea map import",
                    body: file,
                    tags: [atlasTag],
                    fromAiText: true,
                  });
                  setFile("");
                }
              }}
            >
              Import as LifeOS note
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </details>
      {map.invalid && (
        <p role="alert">
          The import note could not be read. Your captures are still available.
        </p>
      )}
      <iframe
        sandbox="allow-scripts"
        title="Idea atlas"
        className="w-full rounded-xl"
        style={{ height: "72dvh", minHeight: 460 }}
        srcDoc={map.src}
      />
    </main>
  );
}
