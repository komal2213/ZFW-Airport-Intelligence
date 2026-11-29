"""ZFW Business Intelligence core analytics package (decoupled from presentation)."""

from .loader import DatasetValidationError, load_csv_directory, load_json_dataset
from .metrics import (
    compute_2019_baseline_deltas,
    compute_hub_summary,
    compute_transparent_scores,
    compute_yoy_series,
    detect_anomalies,
    evaluate_exploratory_forecast,
)
from .exporter import export_cleaned_json, export_markdown_brief

__all__ = [
    "DatasetValidationError",
    "load_json_dataset",
    "load_csv_directory",
    "compute_yoy_series",
    "compute_2019_baseline_deltas",
    "detect_anomalies",
    "evaluate_exploratory_forecast",
    "compute_transparent_scores",
    "compute_hub_summary",
    "export_cleaned_json",
    "export_markdown_brief",
]
