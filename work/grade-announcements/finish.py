from pathlib import Path
import shutil
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website'); scratch=Path('/Users/stephengzy/Documents/Codex/2026-09-09/create-an-image-of/work/grade-announcements')
shutil.copy(scratch/'README.md',root/'integrations/google-apps-script/README.md')
shutil.copy(scratch/'grade-announcements.test.js',root/'test/grade-announcements.test.js')
p=root/'src/sources/connectors/grade-announcements.js';t=p.read_text().replace("if (new Date(date+'T12:00:00Z').toISOString().slice(0,10) === date)","if (Number.isFinite(Date.parse(date+'T12:00:00Z')) && new Date(date+'T12:00:00Z').toISOString().slice(0,10) === date)");p.write_text(t)
