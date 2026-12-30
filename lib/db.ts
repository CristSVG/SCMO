import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Suggestions } from "@/lib/suggestions";
import type { Format, HookStyle, Source, Video, VideoInput } from "@/lib/video";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    format TEXT NOT NULL,
    idea TEXT NOT NULL,
    suggestions TEXT NOT NULL,
    created_on TEXT NOT NULL DEFAULT (date('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_id INTEGER REFERENCES drafts(id) ON DELETE SET NULL,
    format TEXT NOT NULL,
    source TEXT NOT NULL,
    title TEXT NOT NULL,
    hook TEXT NOT NULL,
    hook_style TEXT NOT NULL,
    topic TEXT NOT NULL,
    length_seconds INTEGER,
    posted_on TEXT,
    views_at_7_days INTEGER,
    average_percent_viewed REAL,
    created_on TEXT NOT NULL DEFAULT (date('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS channel (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    about TEXT NOT NULL,
    audience TEXT NOT NULL,
    voice TEXT NOT NULL
  );
`;

function open(): DatabaseSync {
  const file = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "optimizer.db");
  mkdirSync(path.dirname(file), { recursive: true });
  const database = new DatabaseSync(file);
  database.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
  database.exec(SCHEMA);
  return database;
}

// Kept on globalThis so hot reload in development reuses one connection.
const holder = globalThis as typeof globalThis & { optimizerDb?: DatabaseSync };
const db = () => (holder.optimizerDb ??= open());

type VideoRow = {
  id: number;
  draft_id: number | null;
  format: Format;
  source: Source;
  title: string;
  hook: string;
  hook_style: HookStyle;
  topic: string;
  length_seconds: number | null;
  posted_on: string | null;
  views_at_7_days: number | null;
  average_percent_viewed: number | null;
  created_on: string;
};

const toVideo = (row: VideoRow): Video => ({
  id: row.id,
  draftId: row.draft_id,
  format: row.format,
  source: row.source,
  title: row.title,
  hook: row.hook,
  hookStyle: row.hook_style,
  topic: row.topic,
  lengthSeconds: row.length_seconds,
  postedOn: row.posted_on,
  viewsAt7Days: row.views_at_7_days,
  averagePercentViewed: row.average_percent_viewed,
  createdOn: row.created_on,
});

const videoValues = (video: VideoInput) => [
  video.draftId,
  video.format,
  video.source,
  video.title,
  video.hook,
  video.hookStyle,
  video.topic,
  video.lengthSeconds,
  video.postedOn,
  video.viewsAt7Days,
  video.averagePercentViewed,
];

/** Planned videos first, then the most recently posted. */
export function listVideos(): Video[] {
  const rows = db()
    .prepare("SELECT * FROM videos ORDER BY posted_on IS NOT NULL, posted_on DESC, id DESC")
    .all() as unknown as VideoRow[];
  return rows.map(toVideo);
}

export function getVideo(id: number): Video | null {
  const row = db().prepare("SELECT * FROM videos WHERE id = ?").get(id) as unknown as
    | VideoRow
    | undefined;
  return row ? toVideo(row) : null;
}

export function createVideo(video: VideoInput): number {
  const result = db()
    .prepare(
      `INSERT INTO videos (draft_id, format, source, title, hook, hook_style, topic,
        length_seconds, posted_on, views_at_7_days, average_percent_viewed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(...videoValues(video));
  return Number(result.lastInsertRowid);
}

export function updateVideo(id: number, video: VideoInput): void {
  db()
    .prepare(
      `UPDATE videos SET draft_id = ?, format = ?, source = ?, title = ?, hook = ?, hook_style = ?,
        topic = ?, length_seconds = ?, posted_on = ?, views_at_7_days = ?, average_percent_viewed = ?
       WHERE id = ?`,
    )
    .run(...videoValues(video), id);
}

export function deleteVideo(id: number): void {
  db().prepare("DELETE FROM videos WHERE id = ?").run(id);
}

export type Draft = {
  id: number;
  format: Format;
  idea: string;
  suggestions: Suggestions;
  createdOn: string;
};

type DraftRow = {
  id: number;
  format: Format;
  idea: string;
  suggestions: string;
  created_on: string;
};

const toDraft = (row: DraftRow): Draft => ({
  id: row.id,
  format: row.format,
  idea: row.idea,
  suggestions: JSON.parse(row.suggestions) as Suggestions,
  createdOn: row.created_on,
});

export function createDraft(format: Format, idea: string, suggestions: Suggestions): number {
  const result = db()
    .prepare("INSERT INTO drafts (format, idea, suggestions) VALUES (?, ?, ?)")
    .run(format, idea, JSON.stringify(suggestions));
  return Number(result.lastInsertRowid);
}

export function getDraft(id: number): Draft | null {
  const row = db().prepare("SELECT * FROM drafts WHERE id = ?").get(id) as unknown as
    | DraftRow
    | undefined;
  return row ? toDraft(row) : null;
}

export function listRecentDrafts(limit: number): Draft[] {
  const rows = db()
    .prepare("SELECT * FROM drafts ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as DraftRow[];
  return rows.map(toDraft);
}

export type Channel = { about: string; audience: string; voice: string };

export function getChannel(): Channel {
  const row = db().prepare("SELECT about, audience, voice FROM channel WHERE id = 1").get() as
    | Channel
    | undefined;
  return { about: row?.about ?? "", audience: row?.audience ?? "", voice: row?.voice ?? "" };
}

export function saveChannel(channel: Channel): void {
  db()
    .prepare(
      `INSERT INTO channel (id, about, audience, voice) VALUES (1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET about = excluded.about, audience = excluded.audience, voice = excluded.voice`,
    )
    .run(channel.about, channel.audience, channel.voice);
}
