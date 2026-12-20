# Setup (you can delete this file after)

1. Create a public repository named exactly like your GitHub username and upload everything in this folder, including the hidden `.github` folder.
2. Open the repository's **Actions** tab. If GitHub asks, click "I understand my workflows, go ahead and enable them".
3. Pick **Update stats** on the left, click **Run workflow**, and wait about a minute. It draws `assets/streak.svg` and `assets/contrib.svg` from your real contributions and commits them.
4. It then repeats every day by itself.

Notes
- GitHub counts days in UTC, so a late-night commit in Nigeria may land on the next UTC day.
- The built-in token sees public contributions. To include private ones, turn on "Include private contributions on my profile" in your GitHub profile settings.
- If the workflow fails with a permissions error: Settings, Actions, General, Workflow permissions, choose "Read and write permissions".
- The font in `scripts/` is Pixelify Sans under the SIL Open Font License (licence file included).
