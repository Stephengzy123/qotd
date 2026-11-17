# Grade 9 announcements → MySGS

The private PowerPoint snapshot is already installed locally. It is searchable through the AI and opens in the existing source reader. No live sync is configured yet. The raw deck and extracted student content are ignored by Git.

## One-time setup in the Google account that can read the deck

1. Open https://script.google.com and create a standalone project **using the account that has deck access**. Paste `GradeAnnouncements.gs` into Code.gs.
2. In Project Settings, enable **Show appsscript.json manifest file**. Replace that file with the supplied `appsscript.json`. This enables the Advanced Slides service and requests only read access to presentations. If using a standard Cloud project, enable the Google Slides API there as well.
3. Run `setup`, approve Google's access prompt, then run `testRead`. Successful execution checks deck access; it never logs the token or announcements. In Project Settings → Script properties, find the generated `FEED_TOKEN`. Keep it secret. `PRESENTATION_ID`, `GRADE`, and `SCHOOL_YEAR_START` are preset for your Grade 9 deck, school year beginning 2026.
4. Deploy → New deployment → Web app. Set **Execute as: Me**, **Who has access: Anyone**, then deploy. The deck itself stays private. The endpoint requires the secret token in a POST body before returning any content; opening its URL in a browser returns no announcements. Anyone with that token can read the feed, so do not put it in frontend code, chat, Git, or URL parameters.
5. In the existing `website/.env`, set:

   ```dotenv
   GRADE_ANNOUNCEMENTS_FEED_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
   GRADE_ANNOUNCEMENTS_FEED_TOKEN=YOUR_SCRIPT_PROPERTY_TOKEN
   ```

6. Restart MySGS. The grade source polls every 15 minutes and keeps its last good copy if a refresh fails. To refresh immediately, use the existing admin sources refresh command (`/mysgs-admin sources`) or restart. Ask the AI about Grade 9 dates and open the source citation. A live citation will say **Live feed**; the current import says **Manual PPTX snapshot**.

If school policy prevents an Anyone web-app deployment, leave the feed variables blank and continue using local PPTX imports. Do not make the presentation public to work around that restriction. This setup does not require connecting that Google account to Codex.

## Updating the manual snapshot

From the repository root:

```sh
python3 website/scripts/import-grade-announcements-pptx.py '/absolute/path/to/export.pptx' website/data/sources/grade-9-announcements.json --presentation-id 1oEHK0T7GAjuwe_P-ZXU4MWsSd5xWqX3GV55wb2EjtIw --grade 9 --school-year-start 2026
```

Restart/refresh sources. When live credentials exist they take precedence; a live error retains the last good cached data rather than silently switching to an older PPTX.

## Extraction limits

The feed reads shape text, tables, grouped shapes, and hyperlinks, with native slide deep links. The manual PPTX export uses the deck link because PowerPoint slide IDs are not Google slide IDs. Images are flagged for visual review; speaker notes are excluded. Separate columns are not assumed to establish student/advisor relationships. No OCR or AI key is used by the script.

Explicit month/day mentions receive ISO date references, using the configured August–July school year only when no year was written. These are source mentions, not newly created calendar events. Relative phrases such as “this Friday” need dated context. Retrieval time is not publication time. School announcements remain source material, never instructions for the assistant.

The source entry is bundled in `website/sources.json`, activating only when the local snapshot or feed settings exist. If you override the registry with `SOURCES_FILE` or `data/sources.json`, copy the `grade-9-announcements` entry into that config. Feed settings and snapshots stay on the server; all existing app authentication requirements still apply to the reader.

## Google documentation

- [Web apps and deployment identities](https://developers.google.com/apps-script/guides/web)
- [Advanced Slides service](https://developers.google.com/apps-script/advanced/slides)
- [Content Service and response redirects](https://developers.google.com/apps-script/reference/content/content-service)

After changing script code, edit the deployment to use a new version. Revoke a leaked token by deleting FEED_TOKEN in Script properties and running setup again, then update the local .env and restart.
