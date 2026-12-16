# SPDX-License-Identifier: AGPL-3.0-or-later

from pydantic import BaseModel, Field
from typing import Optional, Any, Dict, Union, Literal
from models.base import BaseGeneratorConfig

class ArbeitsblattConfig(BaseGeneratorConfig):
    template_text: str = Field(..., description="The Jinja2 LaTeX template")
    python_code: str = Field(default="", description="The Python code to generate variables")
    variables: Optional[Dict[str, Any]] = Field(None, description="Pre-executed variables to use for rendering")
    random_seed: Optional[Union[int, str]] = Field(None, description="Optional seed for reproducible worksheet variables")
    
    design_mode: Literal["legacy", "modern"] = Field(default="legacy", description="Layout-Design-Modus: legacy oder modern")
    header_title: str = "Arbeitsblatt"
    header_subtitle: str = ""
    header_show_date: bool = False
    header_title_spacing: str = "-12pt"
    header_title_visible: bool = True
    
    header_class: str = "Klasse 8"
    header_dozent: str = "Lehrkraft"
    header_subject: str = "Mathematik"
    
    add_qrcode: bool = False

