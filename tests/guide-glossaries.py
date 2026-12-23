"""Run in Homer-Household with Node and pypdfium2. Verify the final PDF text."""
import json
import re
import subprocess
import pypdfium2 as pdf

lessons = json.loads(subprocess.check_output(["node", "-e", """
const {glossary}=require('./public/skill-terms.js'),{lessonText}=require('./tools/guide-glossary.cjs');
const diagram=require('./curriculum/diagrams');
const all={repaint:require('./public/repaint'),...require('./public/filter-lessons'),...require('./curriculum/repairs')};
console.log(JSON.stringify(Object.fromEntries(Object.entries(all).map(([id,l])=>[id,glossary(id,[
  ...lessonText(l), ...(l.review ? [diagram(id).replace(/<[^>]+>/g,' ')] : []),
  ...(id==='repaint' ? ['Matte','Flat','Satin'] : [])
])]))));
"""]))


def normalized(text):
    return re.sub(r'\s+', '', text.casefold().replace('\ufffe', '-'))


assert len(lessons) == 12
for skill, entries in lessons.items():
    directory = 'public' if skill in ['repaint', 'air', 'dishwasher', 'water'] else 'curriculum'
    start = 11 if skill == 'repaint' else 3 if directory == 'public' else 4
    with pdf.PdfDocument(f'{directory}/{skill}-guide.pdf') as doc:
        pages = [normalized(page.get_textpage().get_text_range()) for page in doc]
        assert len(pages) > start
        for i, text in enumerate(pages):
            assert ('glossary' in text) == (i >= start), (skill, i)
            assert f'{i+1}/{len(pages)}' in text, (skill, i, 'page numbering')
        for label, definition in entries:
            assert any(normalized(label) in page and normalized(definition) in page
                       for page in pages[start:]), (skill, label, definition)
        print(skill, len(entries), 'lesson terms verified')
