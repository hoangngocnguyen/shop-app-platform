"""Build the Shop4U user guide DOCX from the Markdown files in this folder."""

from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT.parent / "Huong_dan_su_dung_Shop4U.docx"
IMAGE_ROOT = ROOT / "images"
FONT = "Times New Roman"


def set_run(run, size=13, bold=None, italic=None):
    run.font.name = FONT
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), FONT)
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor(0, 0, 0)


def add_inline(paragraph, text, size=13):
    # Support the guide's bold and inline-code conventions, both rendered black.
    for token in re.split(r"(\*\*.*?\*\*|`[^`]*`|\*[^*]+\*)", text):
        if not token:
            continue
        if token.startswith("**") and token.endswith("**"):
            run = paragraph.add_run(token[2:-2]); set_run(run, size, bold=True)
        elif token.startswith("`") and token.endswith("`"):
            run = paragraph.add_run(token[1:-1]); set_run(run, size)
        elif token.startswith("*") and token.endswith("*"):
            run = paragraph.add_run(token[1:-1]); set_run(run, size, italic=True)
        else:
            run = paragraph.add_run(token); set_run(run, size)


def shade(cell, fill="F2F2F2"):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd"); shd.set(qn("w:fill"), fill); tc_pr.append(shd)


def set_cell_text(cell, text, bold=False):
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    add_inline(p, text, 12)
    if bold:
        for run in p.runs:
            run.bold = True
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_image(doc, base_dir, relative, description, figure_number):
    path = (base_dir / relative).resolve()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(1)
    p.paragraph_format.keep_with_next = True
    if path.is_file() and path.stat().st_size > 0:
        try:
            p.add_run().add_picture(str(path), width=Cm(15))
        except Exception:
            add_inline(p, f"[Chưa có ảnh: {Path(relative).name}]")
    else:
        add_inline(p, f"[Chưa có ảnh: {Path(relative).name}]")
    if p.text.startswith("[Chưa có ảnh:"):
        border = OxmlElement("w:pBdr")
        for side in ("top", "bottom", "left", "right"):
            edge = OxmlElement(f"w:{side}")
            edge.set(qn("w:val"), "single")
            edge.set(qn("w:sz"), "4")
            border.append(edge)
        p._p.get_or_add_pPr().append(border)
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(6)
    add_inline(cap, f"Hình {figure_number}. {description}", 11)
    for run in cap.runs: set_run(run, 11, italic=True)


def guide_sections():
    intro = ROOT / "01-gioi-thieu.md"
    yield intro, intro.read_text(encoding="utf-8-sig")
    outline = (ROOT / "README.md").read_text(encoding="utf-8-sig")
    chapters = re.split(r"(?m)^## (?=[1-6]\. )", outline)
    for number, folder in enumerate(("02-khach-hang", "03-quan-tri-vien", "04-shipper"), 3):
        yield ROOT / "README.md", "# " + chapters[number]
        for path in sorted((ROOT / folder).glob("*.md"), key=lambda p: tuple(map(int, p.stem.split("-")[0].split(".")))):
            yield path, path.read_text(encoding="utf-8-sig")
    faq = ROOT / "05-faq-ho-tro.md"
    yield faq, faq.read_text(encoding="utf-8-sig")


def add_page_number(section):
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = footer.add_run(); set_run(run, 11)
    begin = OxmlElement("w:fldChar"); begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText"); instr.set(qn("xml:space"), "preserve"); instr.text = " PAGE "
    separate = OxmlElement("w:fldChar"); separate.set(qn("w:fldCharType"), "separate")
    value = OxmlElement("w:t"); value.text = "1"
    end = OxmlElement("w:fldChar"); end.set(qn("w:fldCharType"), "end")
    run._r.extend([begin, instr, separate, value, end])


def setup(doc):
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.left_margin, sec.right_margin = Cm(3), Cm(2)
    sec.top_margin, sec.bottom_margin = Cm(2), Cm(2)
    add_page_number(sec)
    styles = doc.styles
    for name in ("Normal", "Title", "Subtitle", "Heading 1", "Heading 2", "Heading 3", "Caption"):
        style = styles[name]
        style.font.name = FONT
        style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
        style.font.color.rgb = RGBColor(0, 0, 0)
    for fonts in doc.part.numbering_part.element.xpath(".//w:rFonts"):
        for attr in list(fonts.attrib):
            del fonts.attrib[attr]
        for attr in ("ascii", "hAnsi", "eastAsia", "cs"):
            fonts.set(qn(f"w:{attr}"), FONT)
    for bullet in doc.part.numbering_part.element.xpath('.//w:lvl[w:numFmt[@w:val="bullet"]]/w:lvlText'):
        bullet.set(qn("w:val"), "•")
    normal = styles["Normal"]
    normal.font.size = Pt(13)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    normal.paragraph_format.line_spacing = 1.3
    normal.paragraph_format.space_after = Pt(6)
    for name in ("List Number", "List Bullet"):
        style = styles[name]
        style.font.name = FONT; style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
        style.font.size = Pt(13); style.font.color.rgb = RGBColor(0, 0, 0)
        style.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        style.paragraph_format.line_spacing = 1.3
        style.paragraph_format.space_after = Pt(6)
    for name, size, before, after, italic in (("Heading 1",16,12,6,False),("Heading 2",14,10,4,False),("Heading 3",13,6,4,True)):
        style = styles[name]; style.font.size = Pt(size); style.font.bold = True; style.font.italic = italic
        style.paragraph_format.space_before = Pt(before); style.paragraph_format.space_after = Pt(after)


def render_markdown(doc, path, source, figure_counts):
    lines = source.splitlines()
    number_id = None
    chapter = None
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()
        if not line or line.strip() == "---": i += 1; continue
        if line.startswith("<!--"):
            comment = line
            while "-->" not in comment and i + 1 < len(lines):
                i += 1; comment += " " + lines[i]
            # Image instructions are the source of the figure and its caption.
            m = re.search(r"(?:Ảnh(?: cần thêm)?):\s*(.*?)\s*—\s*(.*?)(?:-->)?$", comment)
            if m:
                figure_counts[chapter] = figure_counts.get(chapter, 0) + 1
                add_image(doc, path.parent, m[1].strip(), m[2].strip(), f"{chapter}.{figure_counts[chapter]}")
            i += 1; continue
        if line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                row = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{3,}:?", c) for c in row): rows.append(row)
                i += 1
            if rows:
                table = doc.add_table(rows=len(rows), cols=max(map(len, rows)))
                table.style = "Table Grid"
                for ri, row in enumerate(rows):
                    for ci in range(len(table.columns)):
                        cell = table.cell(ri, ci)
                        set_cell_text(cell, row[ci] if ci < len(row) else "", bold=(ri == 0))
                        if ri == 0: shade(cell)
            continue
        if line.startswith("### ") or line.startswith("## ") or line.startswith("# "):
            level = 3 if line.startswith("### ") else (2 if line.startswith("## ") else 1)
            title = line[level + 1:].strip()
            section_number = re.match(r"(\d+(?:\.\d+)*)\.", title)
            if section_number:
                chapter = section_number[1].split(".")[0]
                level = min(3, len(section_number[1].split(".")))
            if level == 1: title = title.upper()
            p = doc.add_paragraph(style=f"Heading {level}"); add_inline(p, title, (16,14,13)[level-1])
            if level == 1:
                for r in p.runs: r.font.bold = True
            i += 1; continue
        if line.startswith("> "):
            p = doc.add_paragraph(); p.paragraph_format.left_indent = Cm(.5); add_inline(p, line[2:]); i += 1; continue
        if re.match(r"^\d+[.)]\s", line):
            p = doc.add_paragraph(style="List Number")
            numbering = doc.part.numbering_part.element
            if line.startswith(("1.", "1)")) or number_id is None:
                abstract = numbering.xpath('./w:abstractNum[w:lvl/w:pStyle[@w:val="ListNumber"]]')[0]
                num = numbering.add_num(int(abstract.get(qn("w:abstractNumId"))))
                num.add_lvlOverride(0).add_startOverride(1)
                number_id = num.numId
            props = p._p.get_or_add_pPr().get_or_add_numPr()
            props.get_or_add_ilvl().val = 0
            props.get_or_add_numId().val = number_id
            add_inline(p, re.sub(r"^\d+[.)]\s+", "", line))
            i += 1
            continue
        if line.lstrip().startswith("- "):
            p = doc.add_paragraph(style="List Bullet"); add_inline(p, line.lstrip()[2:]); i += 1; continue
        p = doc.add_paragraph(); add_inline(p, line); i += 1


def main():
    doc = Document(); setup(doc)
    figure_counts = {}
    for idx, (path, source) in enumerate(guide_sections()):
        start = len(doc.paragraphs)
        render_markdown(doc, path, source, figure_counts)
        if idx and path.name in ("README.md", "05-faq-ho-tro.md"):
            doc.paragraphs[start].paragraph_format.page_break_before = True
    doc.core_properties.title = "Tài liệu hướng dẫn sử dụng hệ thống Shop4U"
    doc.core_properties.subject = "Hướng dẫn khách hàng, quản trị viên và shipper"
    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    main()
