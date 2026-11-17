from pathlib import Path
import shutil,json
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
scratch=Path('/Users/stephengzy/Documents/Codex/2026-09-09/create-an-image-of/work/grade-announcements')
dest=root/'integrations/google-apps-script';dest.mkdir(parents=True,exist_ok=True)
for name in ['GradeAnnouncements.gs','appsscript.json']:shutil.copy(scratch/name,dest/name)
(root/'scripts').mkdir(exist_ok=True)
shutil.copy(scratch/'import_grade_pptx.py',root/'scripts/import-grade-announcements-pptx.py')
shutil.copy(scratch/'grade-announcements.js',root/'src/sources/connectors/grade-announcements.js')
p=root/'sources.json'; data=json.loads(p.read_text());data['sources'].append({'id':'grade-9-announcements','type':'google-slides-announcements','label':'Grade 9 announcements','kind':'grade-announcements','presentationId':'1oEHK0T7GAjuwe_P-ZXU4MWsSd5xWqX3GV55wb2EjtIw','path':'grade-9-announcements.json','optional':True,'refreshMinutes':15});p.write_text(json.dumps(data,indent=2)+'\n')
p=root/'src/sources/index.js';t=p.read_text();needle='    if (!s || s.enabled === false) return false;';t=t.replace(needle,needle+'''
    if (s.optional && s.type === 'google-slides-announcements' &&
      !process.env.GRADE_ANNOUNCEMENTS_FEED_URL && !process.env.GRADE_ANNOUNCEMENTS_FEED_TOKEN &&
      !helpers.listLocal().includes(s.path)) return false;''');p.write_text(t)
p=root/'src/knowledge/index.js';t=p.read_text().replace("u.hash = ''; return u.href;", "if (!(u.hostname === 'docs.google.com' && u.pathname.startsWith('/presentation/') && u.hash.startsWith('#slide=id.'))) u.hash = ''; return u.href;");p.write_text(t)
for name in ['.env.example','.env']:
 p=root/name;t=p.read_text();
 if 'GRADE_ANNOUNCEMENTS_FEED_URL=' not in t:p.write_text(t+'\n# Grade announcements: Apps Script deployment URL and Script Properties FEED_TOKEN\nGRADE_ANNOUNCEMENTS_FEED_URL=\nGRADE_ANNOUNCEMENTS_FEED_TOKEN=\n')
