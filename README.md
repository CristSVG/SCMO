# Social Media Optimizer

Helps you get more people to click on, keep watching and share your YouTube videos, YouTube Shorts and Instagram Reels.

1. **New idea:** describe a video or paste a script. You get openings, titles, thumbnail ideas, the spots where you'd lose viewers, and a caption.
2. **My videos:** save the version you pick, import from YouTube, or add your own. Importing again about 10 days after posting fills in a video's first-week stats. For Reels, add the views yourself after seven days.
3. **What works:** see which openings, topics and lengths beat your usual views. Your results also go into the next round of suggestions.
4. **Is this app helping?** Take turns between the app's suggestions and your own ideas for 20 videos, and it compares the two.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or later.

```bash
npm install
cp .env.example .env.local   # then add your Claude API key
npm run dev
```

Open http://localhost:3000. The key is only needed for suggestions, and those requests are billed to your Claude Console account. To sign in instead of using a key, delete the `ANTHROPIC_API_KEY` line and run:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

## Import from YouTube

The app's **YouTube** page walks you through this once:

1. On Google's [Personal mode page](https://console.cloud.google.com/auth/overview/personal), create a project with a **Desktop app** client, using the Google account that owns your channel.
2. Turn on the [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and the [YouTube Analytics API](https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com) for that project.
3. Put the client ID and secret in `.env.local`, restart the app, then choose **Connect YouTube**.

After that, **Import from YouTube** adds your newest 100 public videos and fills in first-week stats. Run it again whenever you like: videos are matched, never duplicated. An idea you planned here is matched by its title. If you changed the title when posting, paste the YouTube link into the video's page.

Two things can't be imported: the opening style, which you pick from a list on My videos, and Instagram Reels stats.

## Good to know

- Everything is stored in `data/optimizer.db` on your computer. Copy that file to back it up.
- Your YouTube sign-in is kept next to it in `youtube-connection.json`. It can only read your channel. Don't share that file.
- Your idea, channel description and a summary of your results are sent to Claude when you ask for suggestions.
- There is no login, so the app only accepts connections from your own computer. Add sign-in before putting it online.

## How results are compared

"Your usual" is the median views, over the first seven days, of your videos in the same format. It needs at least three. Each video is scored as a multiple of that, which is how a Short and a long video can share a chart. Groups with fewer than three videos are marked as too few to tell. Even six videos is a sign and not proof.

Imported views are YouTube's "engaged views", because YouTube has redefined ordinary views twice since 2025 and those aren't comparable over time.

## Checks

```bash
npm test
npm run typecheck
npm run build
```
