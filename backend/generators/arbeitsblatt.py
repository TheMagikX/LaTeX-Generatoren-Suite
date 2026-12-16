# SPDX-License-Identifier: AGPL-3.0-or-later

import re
from typing import Any
from jinja2.sandbox import ImmutableSandboxedEnvironment
from jinja2.exceptions import SecurityError
from models.arbeitsblatt import ArbeitsblattConfig
from core.latex_document import COPYRIGHT_COMMENT, HYPERSETUP_BASIC
import config

_SANDBOXED_JINJA_ENV = ImmutableSandboxedEnvironment(
    trim_blocks=True,
    lstrip_blocks=True,
)


def _is_safe_json_value(val: Any, depth: int = 0) -> bool:
    """Recursively verifies that a value contains only basic JSON-serializable types."""
    if depth > 10:
        return False
    if isinstance(val, (str, int, float, bool, type(None))):
        return True
    if isinstance(val, list):
        return all(_is_safe_json_value(item, depth + 1) for item in val)
    if isinstance(val, dict):
        return all(
            isinstance(k, str) and not k.startswith("_") and _is_safe_json_value(v, depth + 1)
            for k, v in val.items()
        )
    return False


def sanitize_worksheet_variables(python_vars: dict | None) -> dict:
    """
    Filters pre-computed worksheet variables (from client-side Pyodide execution)
    to ensure only safe JSON primitive/collection types are passed to the Jinja2 sandbox.
    """
    if not isinstance(python_vars, dict):
        return {}
    clean_vars = {}
    for k, v in python_vars.items():
        if not isinstance(k, str) or k == "__builtins__" or k.startswith("_"):
            continue
        if _is_safe_json_value(v):
            clean_vars[k] = v
    return clean_vars


def _escape_latex_error_text(text: str) -> str:
    """Maskiert LaTeX-Sonderzeichen in Fehlermeldungen für sicheres Rendering."""
    replacements = {
        "\\": r"\textbackslash{}",
        "{": r"\{",
        "}": r"\}",
        "$": r"\$",
        "&": r"\&",
        "#": r"\#",
        "^": r"\textasciicircum{}",
        "_": r"\_",
        "~": r"\textasciitilde{}",
        "%": r"\%",
    }
    return "".join(replacements.get(ch, ch) for ch in str(text))


def _render_jinja_error_document(comment_prefix: str, heading: str, error: Exception) -> str:
    """Erzeugt ein vollständig kompilierbares LaTeX-Dokument zur Anzeige von Jinja2-Fehlern."""
    raw_msg = str(error).replace("\r", " ").replace("\n", " ")
    safe_msg = _escape_latex_error_text(raw_msg)
    return (
        f"%% {comment_prefix}: {raw_msg}\n"
        "\\documentclass[11pt,a4paper]{article}\n"
        "\\usepackage[a4paper,margin=20mm]{geometry}\n"
        "\\setlength{\\parindent}{0pt}\n"
        "\\begin{document}\n"
        f"\\textbf{{{heading}}}\\\\[0.5em]\n"
        f"\\texttt{{{safe_msg}}}\n"
        "\\end{document}\n"
    )


def generate_arbeitsblatt_latex(cfg: ArbeitsblattConfig, show_solution: bool, python_vars: dict) -> str:
    """
    Renders the Jinja2 template inside an ImmutableSandboxedEnvironment and wraps it in a full LaTeX document.
    """
    pv = sanitize_worksheet_variables(python_vars)
    pv["show_solution"] = show_solution

    try:
        jinja_template = _SANDBOXED_JINJA_ENV.from_string(cfg.template_text)
        rendered_body = jinja_template.render(**pv)
        # Remove excessive empty lines
        rendered_body = re.sub(r'\n{3,}', '\n\n', rendered_body)
    except SecurityError as se:
        return _render_jinja_error_document("Jinja-Security Error", "Sicherheitsfehler im Template:", se)
    except Exception as e:
        return _render_jinja_error_document("Jinja-Template Error", "Error:", e)

    ki_disclaimer = r"\tiny \textit{Dieses Dokument wurde computergestützt erstellt. Trotz sorgfältiger Prüfung erfolgt die Bereitstellung ohne Gewähr auf Richtigkeit.}"
    generated_seed = cfg.random_seed
    is_modern = getattr(cfg, "design_mode", "legacy") == "modern"

    title_text = cfg.header_title
    if show_solution:
        title_text += " - Lösungen"

    pkts = config.get_latex_input_path("Pakete.tex") if cfg.pakete_laden else ""
    cmds_tex = config.get_latex_input_path("commands.tex") if cfg.command_laden else ""
    font_tex = config.get_font_input_path(getattr(cfg, 'font_family', "Lato"))

    # Specific paths from OLD_FILES
    exam_deutsch = config.get_latex_input_path("ExamDeutsch.tex")
    additional_inputs = config.get_additional_inputs_latex(fallback_to_defaults=True)

    if is_modern:
        modern_design_tex = config.get_latex_input_path("ModernDesign.tex")
        header_and_footer = f"""
%%Kopf und Fußzeile
\\newcommand{{\\dozent}}{{{cfg.header_dozent}}}
\\newcommand{{\\lehrer}}{{{cfg.header_dozent}}}
\\newcommand{{\\fach}}{{{cfg.header_subject}}}
\\newcommand{{\\klasse}}{{{cfg.header_class}}}
\\newcommand{{\\datum}}{{}}
\\pagestyle{{headandfoot}}
\\firstpageheadrule
\\runningheadrule
\\firstpageheader{{\\small\\color{{black!65}}\\lehrer}}{{\\small\\color{{black!65}}\\datum}}{{\\small\\color{{black!65}}\\fach, \\klasse}}
\\runningheader{{\\small\\color{{black!65}}\\lehrer}}{{\\small\\color{{black!65}}\\datum}}{{\\small\\color{{black!65}}\\fach, \\klasse}}
\\firstpagefooter{{}}{{{ki_disclaimer}}}{{\\tiny seed: {generated_seed}}}
\\runningfooter{{}}{{{ki_disclaimer}}}{{}}
"""
        subtitle_text = (getattr(cfg, "header_subtitle", "") or "").strip()
        show_date = getattr(cfg, "header_show_date", False)
        title_macro = "\\titelblock" if show_date else "\\titelblockohnename"
        if cfg.header_title_visible:
            title_cmd = (
                f"\n    {title_macro}[{subtitle_text}]{{{title_text}}}\n"
                if subtitle_text
                else f"\n    {title_macro}{{{title_text}}}\n"
            )
        else:
            title_cmd = ""
        latex = f"""\\documentclass[11pt, addpoints, answers]{{exam}}
{pkts}
{cmds_tex}
{exam_deutsch}

\\usepackage{{setspace}}
\\setstretch{{1.15}}
\\usepackage{{tabularray}}
\\usepackage{{microtype}}

{font_tex}
\\usepackage{{icomma}}
\\usepackage[a4paper,left=20mm,right=20mm,top=22mm,bottom=20mm,footskip=0.6cm,headsep=0.5cm]{{geometry}}
\\setlength{{\\parindent}}{{0pt}}

{additional_inputs}
{modern_design_tex}
{HYPERSETUP_BASIC}

\\begin{{document}}
\\aufgabenbezeichnungalseigenezeile
{header_and_footer}
{title_cmd}
{rendered_body}
\\end{{document}}

{COPYRIGHT_COMMENT}
"""
        return latex

    header_and_footer = f"""
%%Kopf und Fußzeile
\\newcommand{{\\dozent}}{{{cfg.header_dozent}}}
\\newcommand{{\\fach}}{{{cfg.header_subject}}}
\\newcommand{{\\klasse}}{{{cfg.header_class}}}
\\newcommand{{\\datum}}{{}}
\\pagestyle{{headandfoot}}
\\firstpageheadrule
\\runningheadrule
\\firstpageheader{{\\dozent}}{{}}{{\\fach, \\klasse}}
\\runningheader{{\\dozent}}{{}}{{\\fach, \\klasse}}
\\firstpagefooter{{}}{{{ki_disclaimer}}}{{\\tiny seed: {generated_seed}}}
\\runningfooter{{}}{{{ki_disclaimer}}}{{}}
"""

    if cfg.header_title_visible:
        title_cmd = f"""
    \\begin{{center}}
        \\Large \\textbf{{{title_text}}}
    \\end{{center}} \\vspace*{{{cfg.header_title_spacing}}}
    """
    else:
        title_cmd = ""

    latex = f"""\\documentclass[11pt, addpoints, answers]{{exam}}
{pkts}
{cmds_tex}
{exam_deutsch}

\\usepackage[onehalfspacing]{{setspace}}
\\usepackage{{lmodern}}
\\usepackage{{tabularray}}

{font_tex}
\\renewcommand{{\\questionshook}}{{%
    \\setlength{{\\leftmargin}}{{0cm}}%
    \\setlength{{\\labelwidth}}{{-\\labelsep}}%
    \\setlength{{\\itemsep}}{{-3pt}}
}}
\\renewcommand{{\\partshook}}{{%
    \\setlength{{\\leftmargin}}{{1.25cm}}
    \\setlength{{\\labelsep}}{{0.35cm}}% Abstand Label→Text
    \\setlength{{\\itemsep}}{{3pt}}% Abstand zwischen Parts
}}%
\\renewcommand{{\\subpartshook}}{{%
    \\setlength{{\\leftmargin}}{{0.6cm}}% wie parts
    \\setlength{{\\labelsep}}{{0.25cm}}% gewünschter Abstand
    \\setlength{{\\itemsep}}{{3pt}}%
}}

\\qformat{{\\textbf{{Aufgabe \\thequestion}} \\hfill}}

\\usepackage{{icomma}}
\\usepackage[a4paper,left=20mm,right=20mm,top=22mm,bottom=17mm,footskip=0.5cm,headsep=0.5cm]{{geometry}}
\\setlength{{\\parindent}}{{0pt}}

{additional_inputs}
{HYPERSETUP_BASIC}

\\providecommand{{\\abstaendeexam}}{{}}
\\providecommand{{\\aufgabenbezeichnungalseigenezeile}}{{\n    \\totalformat{{\\textbf{{(\\totalpoints \\space Punkte)}}}}\n    \\qformat{{\\textbf{{Aufgabe \\thequestion}} \\hfill}}\n}}

\\begin{{document}}
\\aufgabenbezeichnungalseigenezeile
{header_and_footer}
{title_cmd}
{rendered_body}
\\end{{document}}

{COPYRIGHT_COMMENT}
"""
    return latex
