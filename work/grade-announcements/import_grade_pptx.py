"""Create a private local feed snapshot from a downloaded grade-announcements PPTX."""
import argparse, datetime, json, posixpath, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

N = {'a':'http://schemas.openxmlformats.org/drawingml/2006/main', 'p':'http://schemas.openxmlformats.org/presentationml/2006/main', 'r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
R = '{http://schemas.openxmlformats.org/package/2006/relationships}'
def text(el):
    return '\n'.join(''.join(t.text or '' for t in para.findall('.//a:t',N)) for para in el.findall('.//a:p',N)).strip()
def import_deck(filename, presentation_id, grade, school_year_start):
    slides=[]
    with zipfile.ZipFile(filename) as archive:
        rels={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(archive.read('ppt/_rels/presentation.xml.rels'))}
        order=ET.fromstring(archive.read('ppt/presentation.xml')).findall('p:sldIdLst/p:sldId',N)
        for index, item in enumerate(order,1):
            target=rels[item.attrib['{'+N['r']+'}id']]
            name=posixpath.normpath(posixpath.join('ppt',target))
            if name.startswith('/'):name=name[1:]
            tree=ET.fromstring(archive.read(name)); mapping={}
            relname=posixpath.dirname(name)+'/_rels/'+posixpath.basename(name)+'.rels'
            if relname in archive.namelist():mapping={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(archive.read(relname)) if r.attrib.get('TargetMode')=='External'}
            blocks=[]
            for element in tree.findall('.//p:sp',N):
                body=text(element)
                if not body:continue
                links=[]
                for run in element.findall('.//a:r',N):
                    for link in run.findall('a:rPr/a:hlinkClick',N):
                        url=mapping.get(link.attrib.get('{'+N['r']+'}id',''),'')
                        if url.startswith(('https://','http://')):links.append({'text':text(run) or ''.join(t.text or '' for t in run.findall('a:t',N)), 'url':url})
                blocks.append({'kind':'text','text':body,'links':links})
            for table in tree.findall('.//a:tbl',N):
                rows=[[text(cell) for cell in row.findall('a:tc',N)] for row in table.findall('a:tr',N)]
                blocks.append({'kind':'table','rows':rows,'text':'\n'.join('\t'.join(row) for row in rows),'links':[]})
            body='\n\n'.join(block['text'] for block in blocks)
            images=len(tree.findall('.//p:pic',N))
            slides.append({'id':f'pptx-slide-{index}','number':index,'title':next((line.strip() for line in body.splitlines() if line.strip()),f'Slide {index}')[:200], 'text':body,'blocks':blocks,'imageCount':images,'needsVisualReview':images>0,'sourceUrl':f'https://docs.google.com/presentation/d/{presentation_id}/edit'})
    return {'ok':True,'version':1,'fetchedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'live':False,'source':{'presentationId':presentation_id,'title':Path(filename).stem,'grade':grade,'schoolYearStart':school_year_start},'slides':slides}
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pptx');parser.add_argument('output');parser.add_argument('--presentation-id',required=True);parser.add_argument('--grade',type=int,default=9);parser.add_argument('--school-year-start',type=int,default=2026)
    args=parser.parse_args();data=import_deck(args.pptx,args.presentation_id,args.grade,args.school_year_start)
    output=Path(args.output);output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');output.chmod(0o600)
    print(json.dumps({'slides':len(data['slides']),'slidesWithImages':sum(s['needsVisualReview'] for s in data['slides']),'output':str(output)}))
