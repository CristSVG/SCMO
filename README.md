# Social Media Optimizer

Helps you get more people to click on, keep watching and share your YouTube videos, YouTube Shorts and Instagram Reels.

1. **New idea:** describe a video or paste a script. You get openings, titles, thumbnail ideas, the spots where you'd lose viewers, and a caption.
2. **My videos:** save the version you pick, or add your own. Seven days after posting, add its views.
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

## Good to know

- Everything is stored in `data/optimizer.db` on your computer. Copy that file to back it up.
- Your idea, channel description and a summary of your results are sent to Claude when you ask for suggestions.
- There is no login, so the app only accepts connections from your own computer. Add sign-in before putting it online.

## How results are compared

"Your usual" is the median views, after seven days, of your videos in the same format. It needs at least three. Each video is scored as a multiple of that, which is how a Short and a long video can share a chart. Groups with fewer than three videos are marked as too few to tell. Even six videos is a sign and not proof.

## Checks

```bash
npm test
npm run typecheck
npm run build
```
