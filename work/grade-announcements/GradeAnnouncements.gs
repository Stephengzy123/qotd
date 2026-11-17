/** Grade announcements feed. Run in the Google account that can view the source deck. */
var DEFAULT_PRESENTATION_ID = '1oEHK0T7GAjuwe_P-ZXU4MWsSd5xWqX3GV55wb2EjtIw';
var MAX_SLIDES = 200;

function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PRESENTATION_ID')) props.setProperty('PRESENTATION_ID', DEFAULT_PRESENTATION_ID);
  if (!props.getProperty('GRADE')) props.setProperty('GRADE', '9');
  if (!props.getProperty('SCHOOL_YEAR_START')) props.setProperty('SCHOOL_YEAR_START', '2026');
  if (!props.getProperty('FEED_TOKEN')) props.setProperty('FEED_TOKEN', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  return 'Settings saved. Copy FEED_TOKEN from Project Settings > Script properties into the MySGS .env file. The token is not logged.';
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function sameToken_(received, expected) {
  received = String(received || ''); expected = String(expected || '');
  if (expected.length < 32) return false;
  var difference = received.length ^ expected.length;
  for (var i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ (received.charCodeAt(i) || 0);
  return difference === 0;
}

// No deck content is returned for a browser GET or URL query token.
function doGet() { return json_({ ok: false, error: 'Send an authenticated POST.' }); }
function doPost(event) {
  try {
    var body = JSON.parse(event && event.postData && event.postData.contents || '{}');
    if (!sameToken_(body.token, PropertiesService.getScriptProperties().getProperty('FEED_TOKEN'))) return json_({ ok: false, error: 'Unauthorized.' });
    return json_(buildSnapshot_());
  } catch (error) {
    return json_({ ok: false, error: 'The announcements could not be read. Check the script account and deck access.' });
  }
}

function collectText_(text) {
  return (text && text.textElements || []).map(function(element) { return element.textRun ? element.textRun.content || '' : ''; }).join('');
}
function collectLinks_(text) {
  return (text && text.textElements || []).flatMap(function(element) {
    var run = element.textRun, url = run && run.style && run.style.link && run.style.link.url;
    return url && /^https?:\/\//.test(url) ? [{ text: String(run.content || '').trim(), url: url }] : [];
  });
}
function readElement_(element, output) {
  if (element.elementGroup) (element.elementGroup.children || []).forEach(function(child) { readElement_(child, output); });
  if (element.shape) {
    var text = collectText_(element.shape.text).trim();
    if (text) output.blocks.push({ id: element.objectId, kind: 'text', text: text, links: collectLinks_(element.shape.text) });
  }
  if (element.table) {
    var links = [];
    var rows = (element.table.tableRows || []).map(function(row) {
      return (row.tableCells || []).map(function(cell) { links = links.concat(collectLinks_(cell.text)); return collectText_(cell.text).trim(); });
    });
    output.blocks.push({ id: element.objectId, kind: 'table', rows: rows, text: rows.map(function(row) { return row.join('\t'); }).join('\n'), links: links });
  }
  if (element.image) output.imageCount++;
}
function buildSnapshot_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PRESENTATION_ID') || DEFAULT_PRESENTATION_ID;
  // Advanced Slides service uses the read-only scope declared in appsscript.json.
  var deck = Slides.Presentations.get(id);
  if ((deck.slides || []).length > MAX_SLIDES) throw new Error('Too many slides.');
  var slides = (deck.slides || []).map(function(slide, index) {
    var output = { blocks: [], imageCount: 0 };
    (slide.pageElements || []).forEach(function(element) { readElement_(element, output); });
    var text = output.blocks.map(function(block) { return block.text; }).join('\n\n');
    if (text.length > 40000) throw new Error('Slide is too long.');
    return {
      id: slide.objectId, number: index + 1,
      title: (text.split('\n').find(function(line) { return line.trim(); }) || 'Slide ' + (index + 1)).trim().slice(0, 200),
      text: text, blocks: output.blocks, imageCount: output.imageCount,
      needsVisualReview: output.imageCount > 0,
      sourceUrl: 'https://docs.google.com/presentation/d/' + id + '/edit#slide=id.' + slide.objectId
    };
  });
  return { ok: true, version: 1, fetchedAt: new Date().toISOString(), live: true,
    source: { presentationId: id, title: deck.title, grade: Number(props.getProperty('GRADE') || 9), schoolYearStart: Number(props.getProperty('SCHOOL_YEAR_START') || 2026) },
    slides: slides
  };
}

// Editor-only check: returns counts, never logs slide contents or the feed token.
function testRead() {
  var snapshot = buildSnapshot_();
  return { title: snapshot.source.title, slides: snapshot.slides.length, slidesWithImages: snapshot.slides.filter(function(slide) { return slide.needsVisualReview; }).length };
}
