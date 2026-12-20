# SPDX-License-Identifier: AGPL-3.0-or-later

import re
from collections import Counter
from typing import List, Optional, Tuple

import numpy as np

from models.statistik import DataMode, DatasetParams

_MAX_FREQ_COUNT_PER_ENTRY = 10_000
_MAX_EXPANDED_DATA_LEN = 50_000

_ALLOWED_FONT_SIZES = frozenset({
    "tiny", "scriptsize", "footnotesize", "small", "normalsize",
    "large", "Large", "LARGE", "huge", "Huge",
})
_SAFE_TICK_LIST_RE = re.compile(r"^[0-9eE+\-.,/\s\\frac{}]+$")


def _sanitize_font_size_cmd(font_size: str, default: str = "normalsize") -> str:
    """Restricts font size names to standard LaTeX size commands (without leading backslash)."""
    if not font_size or not isinstance(font_size, str):
        return default.lstrip("\\")
    name = font_size.strip().lstrip("\\")
    if name in _ALLOWED_FONT_SIZES:
        return name
    return default.lstrip("\\")


def _sanitize_tick_list(tick_list: str) -> str:
    """Validates a comma-separated list of numeric/fraction ticks for TikZ/pgfplots."""
    if not tick_list or not isinstance(tick_list, str):
        return ""
    cleaned = " ".join(tick_list.split()).strip()
    if not cleaned:
        return ""
    if any(ch in cleaned for ch in "][;"):
        return ""
    if cleaned.count("{") != cleaned.count("}"):
        return ""
    if _SAFE_TICK_LIST_RE.match(cleaned):
        return cleaned
    return ""


def parse_frequency_data(freq_string: str) -> List[float]:
    """Parse 'value:count' or 'value,count' pairs into an expanded list of floats."""
    result: List[float] = []
    for pair in re.split(r'[;\n]+', freq_string):
        pair = pair.strip()
        if not pair:
            continue
        sep = ':' if ':' in pair else ','
        parts = pair.split(sep, 1)
        if len(parts) != 2:
            continue
        try:
            val = float(parts[0].strip().replace(',', '.'))
            count = int(float(parts[1].strip().replace(',', '.')))
            safe_count = min(max(count, 0), _MAX_FREQ_COUNT_PER_ENTRY)
            remaining = _MAX_EXPANDED_DATA_LEN - len(result)
            if remaining <= 0:
                break
            result.extend([val] * min(safe_count, remaining))
        except (ValueError, IndexError, OverflowError):
            continue
    return result


def get_dataset_data(ds) -> List[float]:
    """Return the effective numeric data for a dataset, honouring DataMode."""
    if ds.data_mode == DataMode.FREQUENCY and ds.freq_data_string:
        return parse_frequency_data(ds.freq_data_string)
    return ds.raw_data


def calculate_params(data: List[float]) -> Optional[DatasetParams]:
    if not data or len(data) == 0:
        return None
    
    data_arr = np.array(data)
    data_arr = data_arr[~np.isnan(data_arr)]
    if len(data_arr) == 0:
        return None

    q1, median, q3 = np.percentile(data_arr, [25, 50, 75])
    
    return DatasetParams(
        min=float(np.min(data_arr)),
        q1=float(q1),
        median=float(median),
        q3=float(q3),
        max=float(np.max(data_arr)),
        mean=float(np.mean(data_arr)),
        std_dev=float(np.std(data_arr, ddof=1)) if len(data_arr) > 1 else 0.0,
        variance=float(np.var(data_arr, ddof=1)) if len(data_arr) > 1 else 0.0,
    )


def _sanitize_label(label: str) -> str:
    return label.replace(',', '').replace('{', '').replace('}', '').strip()


def _format_coord_lbl(l: str) -> str:
    s = _sanitize_label(l)
    return f"{{{s}}}" if " " in s else s


def _format_num_val(v: float) -> str:
    return f"{int(v)}" if v.is_integer() else f"{v:.4f}".rstrip('0').rstrip('.')


def parse_barchart_data(ds) -> Tuple[List[str], List[float]]:
    """
    Returns (labels, heights) for a dataset in bar chart mode.
    Handles:
    1. Frequency mode:
       'Montag: 3' -> ('Montag', 3)
       'Note 1: 4' -> ('Note 1', 4)
    2. Raw mode:
       - Urliste of items / numbers to count: '1, 2, 2, 3, 2, 5' -> (['1', '2', '3', '5'], [1, 3, 1, 1])
       - Urliste of categories: 'Mo, Di, Di, Mi' -> (['Mo', 'Di', 'Mi'], [1, 2, 1])
       - Direct raw numbers with matching bar_labels_string
    """
    labels: List[str] = []
    values: List[float] = []

    # Case 1: Frequency mode
    if ds.data_mode == DataMode.FREQUENCY and ds.freq_data_string:
        for pair in re.split(r'[;\n]+', ds.freq_data_string):
            pair = pair.strip()
            if not pair:
                continue
            sep = ':' if ':' in pair else ','
            parts = pair.split(sep, 1)
            if len(parts) != 2:
                continue
            lbl = parts[0].strip()
            count_str = parts[1].strip().replace(',', '.')
            try:
                cnt = float(count_str)
            except ValueError:
                continue
            labels.append(lbl)
            values.append(cnt)

        # If user explicitly specified bar_labels_string with matching count, override
        if ds.bar_labels_string and ds.bar_labels_string.strip():
            custom_labels = [_sanitize_label(l) for l in ds.bar_labels_string.split(',') if l.strip()]
            if len(custom_labels) == len(labels):
                labels = custom_labels

        return labels, values

    # Case 2: Raw mode
    if ds.raw_data_string and ds.raw_data_string.strip():
        custom_labels = []
        if ds.bar_labels_string and ds.bar_labels_string.strip():
            custom_labels = [_sanitize_label(l) for l in ds.bar_labels_string.split(',') if l.strip()]

        raw_str = ds.raw_data_string.strip()

        # If custom labels exist and raw_data matches length, treat as direct heights
        if custom_labels and len(ds.raw_data) == len(custom_labels) and len(ds.raw_data) > 0:
            return custom_labels, [float(v) for v in ds.raw_data]

        # Otherwise treat raw input as an Urliste (sample) and count occurrences
        tokens = [t.strip() for t in re.split(r'[,;\n\s]+', raw_str) if t.strip()]
        if tokens:
            all_numeric = True
            parsed_nums = []
            for t in tokens:
                try:
                    num = float(t.replace(',', '.'))
                    parsed_nums.append(num)
                except ValueError:
                    all_numeric = False
                    break

            if all_numeric and parsed_nums:
                counts = Counter(parsed_nums)
                for k in sorted(counts.keys()):
                    lbl_str = str(int(k)) if k.is_integer() else str(k)
                    labels.append(lbl_str)
                    values.append(float(counts[k]))
            else:
                counts = Counter(tokens)
                seen = set()
                for t in tokens:
                    if t not in seen:
                        seen.add(t)
                        labels.append(_sanitize_label(t))
                        values.append(float(counts[t]))

            return labels, values

    # Fallback to ds.raw_data numbers if available
    if ds.raw_data:
        custom_labels = []
        if ds.bar_labels_string and ds.bar_labels_string.strip():
            custom_labels = [_sanitize_label(l) for l in ds.bar_labels_string.split(',') if l.strip()]
        if custom_labels and len(custom_labels) == len(ds.raw_data):
            return custom_labels, [float(v) for v in ds.raw_data]
        return [str(i + 1) for i in range(len(ds.raw_data))], [float(v) for v in ds.raw_data]

    return [], []
