import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Suggestions } from "@/lib/suggestions";
import type { Format, HookStyle, Source, Video, VideoInput } from "@/lib/video";

const FIRST_SCHEMA = `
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

/** Adds the YouTube columns and lets hook_style be empty, which SQLite can only do by rebuilding the table. */
const ADD_YOUTUBE = `
  CREATE TABLE videos_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_id INTEGER REFERENCES drafts(id) ON DELETE SET NULL,
    format TEXT NOT NULL,
    source TEXT NOT NULL,
    title TEXT NOT NULL,
    hook TEXT NOT NULL,
    hook_style TEXT,
    topic TEXT NOT NULL,
    length_seconds INTEGER,
    posted_on TEXT,
    views_at_7_days INTEGER,
    average_percent_viewed REAL,
    youtube_id TEXT UNIQUE,
    stats_from_youtube INTEGER NOT NULL DEFAULT 0,
    created_on TEXT NOT NULL DEFAULT (date('now', 'localtime'))
  );
  INSERT INTO videos_new (id, draft_id, format, source, title, hook, hook_style, topic, length_seconds,
    posted_on, views_at_7_days, average_percent_viewed, created_on)
  SELECT id, draft_id, format, source, title, hook, hook_style, topic, length_seconds,
    posted_on, views_at_7_days, average_percent_viewed, created_on FROM videos;
  DROP TABLE videos;
  ALTER TABLE videos_new RENAME TO videos;
`;

/** Each entry runs once, in order. Add new ones to the end and never edit old ones. */
const MIGRATIONS = [FIRST_SCHEMA, ADD_YOUTUBE];

function migrate(database: DatabaseSync): void {
  // Takes the write lock first, so two processes starting together can't both migrate.
  database.exec("BEGIN IMMEDIATE");
  try {
    const { user_version: done } = database.prepare("PRAGMA user_version").get() as {
      user_version: number;
    };
    for (const migration of MIGRATIONS.slice(done)) database.exec(migration);
    database.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function databaseFile(): string {
  return process.env.DATABASE_PATH || path.join(process.cwd(), "data", "optimizer.db");
}

function open(): DatabaseSync {
  const file = databaseFile();
  mkdirSync(path.dirname(file), { recursive: true });
  const database = new DatabaseSync(file);
  database.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
  migrate(database);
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
  hook_style: HookStyle | null;
  topic: string;
  length_seconds: number | null;
  posted_on: string | null;
  views_at_7_days: number | null;
  average_percent_viewed: number | null;
  youtube_id: string | null;
  stats_from_youtube: number;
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
  youtubeId: row.youtube_id,
  statsFromYoutube: row.stats_from_youtube === 1,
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
  video.youtubeId,
  Number(video.statsFromYoutube),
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
        length_seconds, posted_on, views_at_7_days, average_percent_viewed, youtube_id, stats_from_youtube)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(...videoValues(video));
  return Number(result.lastInsertRowid);
}

export function updateVideo(id: number, video: VideoInput): void {
  db()
    .prepare(
      `UPDATE videos SET draft_id = ?, format = ?, source = ?, title = ?, hook = ?, hook_style = ?,
        topic = ?, length_seconds = ?, posted_on = ?, views_at_7_days = ?, average_percent_viewed = ?,
        youtube_id = ?, stats_from_youtube = ?
       WHERE id = ?`,
    )
    .run(...videoValues(video), id);
}

export function findVideoByYoutubeId(youtubeId: string): Video | null {
  const row = db().prepare("SELECT * FROM videos WHERE youtube_id = ?").get(youtubeId) as unknown as
    | VideoRow
    | undefined;
  return row ? toVideo(row) : null;
}

export function setHookStyle(id: number, hookStyle: HookStyle | null): void {
  db().prepare("UPDATE videos SET hook_style = ? WHERE id = ?").run(hookStyle, id);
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
