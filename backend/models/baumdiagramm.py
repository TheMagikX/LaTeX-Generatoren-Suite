# SPDX-License-Identifier: AGPL-3.0-or-later

from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Union
from enum import Enum
from models.base import BaseGeneratorConfig

class GrowDirection(str, Enum):
    right = "right"
    down = "down"
    up = "up"
    left = "left"

class NodeShape(str, Enum):
    circle = "circle"
    rectangle = "rectangle"
    coordinate = "coordinate"

class EdgePositioning(str, Enum):
    auto = "Neben Pfad (Auto)"
    outside = "Außen (Smart)"
    inside = "Innen (Smart)"
    on_path = "Auf Pfad (Deckend)"

class TreeMode(str, Enum):
    symmetric = "Symmetrisch (Standard)"
    flexible = "Flexibel (Individuell)"
    hit_count = "Anzahl Treffer"

class ProbFormat(str, Enum):
    fraction = "fraction"
    decimal = "decimal"
    percent = "percent"

class BaumNodeConfig(BaseModel):
    label: str = ""
    labelHidden: bool = False
    edge_label: str = ""
    edgeLabelHidden: bool = False
    prob_value: Optional[float] = None
    node_style: Optional[str] = None
    edge_style: Optional[str] = None
    num_children: int = Field(default=2, ge=0, le=8)

class LevelLabelConfig(BaseModel):
    enabled: bool = False
    offset: float = -4.0
    style: str = "font=\\bfseries\\small, darkgray"
    texts: Dict[int, str] = {}

class HighlightConfig(BaseModel):
    enabled: bool = False
    style: Optional[str] = None

class TreeStyleConfig(BaseModel):
    level_distance: float = 1.5
    sibling_distance_base: float = 2.5
    manual_sibling_dist_active: bool = False
    manual_sibling_distances: Dict[int, float] = {}
    grow_direction: GrowDirection = GrowDirection.down
    node_shape: NodeShape = NodeShape.circle
    global_node_style: str = "inner sep=2pt, font=\\small"
    global_edge_style: str = "midway, font=\\scriptsize, inner sep=1pt"
    edge_positioning: EdgePositioning = EdgePositioning.outside
    hide_edge_labels: bool = False
    highlight_style_default: str = "draw=red!70!black, line width=2pt, opacity=0.6, line cap=round"

class BaumdiagrammConfig(BaseGeneratorConfig):
    mode: TreeMode = TreeMode.symmetric
    max_depth: int = Field(default=2, ge=1, le=8)
    branches_global: int = Field(default=2, ge=1, le=8)
    use_numeric_probs: bool = False
    prob_format: ProbFormat = ProbFormat.fraction
    prob_decimals: int = Field(default=2, ge=0, le=6)
    
    root_node: BaumNodeConfig = BaumNodeConfig(label="", num_children=2)
    nodes: Dict[str, BaumNodeConfig] = {}
    
    level_labels: LevelLabelConfig = LevelLabelConfig()
    
    results: Dict[str, str] = {}
    highlights: Dict[str, HighlightConfig] = {}
    
    # Path probability display settings
    show_path_prob_display: bool = False
    show_path_prob_in_result: bool = False
    style_results: str = "draw=none, shape=rectangle, font=\\tiny, gray"
    style_result_dist: float = 0.5
    width_cm: float = 12.0

    # Hit-count (Binomial grid) settings
    hit_prob: float = Field(default=0.5, ge=0.0, le=1.0)
    hit_edge_label: str = ""
    miss_edge_label: str = ""
    hide_hit_node_labels: bool = False
    hit_on_right: bool = False

    style: TreeStyleConfig = TreeStyleConfig()
    
    preamble_add: str = ""

