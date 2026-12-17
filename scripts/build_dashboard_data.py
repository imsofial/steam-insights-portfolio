"""Build small, anonymous aggregates for the static portfolio website.

Run from the repository root after executing the preparation and modeling
notebooks. Raw game and review records are deliberately not shipped to Pages.
"""

from __future__ import annotations

import json
import argparse
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
PERIODS = {
    "all": (1997, 2025),
    "recent": (2020, 2023),
    "new": (2024, 2025),
}
THRESHOLDS = (20, 100)
PRICE_EDGES = (-1, 499, 999, 1999, 3999, np.inf)
PRICE_LABELS = ("до $4.99", "$5–9.99", "$10–19.99", "$20–39.99", "$40+")


def segment_rows(frame: pd.DataFrame, column: str) -> list[dict]:
    labels = frame[[column, "positive_ratio"]].dropna(subset=[column]).copy()
    labels[column] = labels[column].str.split(", ")
    labels = labels.explode(column)
    labels = labels[labels[column].notna() & labels[column].ne("")]
    group = labels.groupby(column)["positive_ratio"].agg(["size", "median"])
    # Selection is by coverage so that small, cherry-picked labels do not lead.
    group = group[group["size"].ge(50)].sort_values("size", ascending=False).head(12)
    return [
        {"label": str(label), "n": int(row["size"]), "median": round(float(row["median"]), 4)}
        for label, row in group.iterrows()
    ]


def price_rows(frame: pd.DataFrame) -> list[dict]:
    selected = frame[frame["mat_currency"].eq("USD") & frame["is_free"].eq(False)].copy()
    selected = selected[selected["mat_final_price"].notna() & selected["mat_final_price"].ge(0)]
    selected["bucket"] = pd.cut(
        selected["mat_final_price"], bins=PRICE_EDGES, labels=PRICE_LABELS
    )
    agg = selected.groupby("bucket", observed=False)["positive_ratio"].agg(["size", "median"])
    return [
        {
            "label": label,
            "n": int(agg.loc[label, "size"]),
            "median": round(float(agg.loc[label, "median"]), 4)
            if agg.loc[label, "size"]
            else None,
        }
        for label in PRICE_LABELS
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, default=ROOT, help="Folder containing prepared CSV files")
    input_dir = parser.parse_args().input_dir
    analysis = pd.read_csv(
        input_dir / "games_prepared_analysis.csv",
        usecols=["appid", "release_year", "review_count", "positive_ratio", "genres_str", "categories_str", "platform_count"],
    )
    full = pd.read_csv(
        input_dir / "games_prepared_full.csv",
        usecols=["appid", "mat_currency", "mat_final_price", "is_free"],
    )
    model_data = pd.read_csv(input_dir / "games_prepared_model.csv", usecols=["appid", "release_year"])
    results = pd.read_csv(input_dir / "model_results.csv")
    assert analysis["appid"].is_unique and model_data["appid"].is_unique
    assert full["appid"].is_unique
    assert set(model_data["appid"]).issubset(set(analysis["appid"]))

    full = analysis.merge(full, on="appid", how="left", validate="one_to_one")
    counts = analysis["review_count"].fillna(0)
    overview = {
        "applications": int(len(analysis)),
        "reviewed": int(counts.gt(0).sum()),
        "reviews": int(counts.sum()),
        "eligible20": int(counts.ge(20).sum()),
        "undated": int(analysis["release_year"].isna().sum()),
        "reviewedWithThreePlatforms": int(
            analysis.loc[counts.gt(0), "platform_count"].eq(3).sum()
        ),
    }
    buckets = [
        {"label": "Без отзывов", "n": int(counts.eq(0).sum())},
        {"label": "1–4", "n": int(counts.between(1, 4).sum())},
        {"label": "5–19", "n": int(counts.between(5, 19).sum())},
        {"label": "20–99", "n": int(counts.between(20, 99).sum())},
        {"label": "100+", "n": int(counts.ge(100).sum())},
    ]
    by_year = analysis["release_year"].value_counts()
    release = [
        {"year": year, "n": int(by_year.get(year, 0))}
        for year in range(2014, 2026)
    ]
    model = {
        "train": int(model_data["release_year"].between(1997, 2023).sum()),
        "test": int(model_data["release_year"].between(2024, 2025).sum()),
        "excluded": int(model_data["release_year"].isna().sum()),
        "scores": [
            {"name": str(r["model"]), "mae": round(float(r["MAE"]), 5), "r2": round(float(r["R2"]), 5)}
            for _, r in results.iterrows()
        ],
    }
    explore = {}
    for period, (first, last) in PERIODS.items():
        scoped = full[full["release_year"].between(first, last)]
        for minimum in THRESHOLDS:
            selection = scoped[scoped["review_count"].ge(minimum)]
            explore[f"{period}_{minimum}"] = {
                "n": int(len(selection)),
                "genres": segment_rows(selection, "genres_str"),
                "categories": segment_rows(selection, "categories_str"),
                "prices": price_rows(selection),
            }
    result = {
        "generatedAt": datetime.now(timezone.utc).date().isoformat(),
        "source": "crainbramp/steam-dataset-2025-multi-modal-gaming-analytics",
        "overview": overview,
        "reviewBuckets": buckets,
        "release": release,
        "model": model,
        "explore": explore,
    }
    output = ROOT / "docs" / "data"
    output.mkdir(parents=True, exist_ok=True)
    compact = json.dumps(result, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    (output / "dashboard.js").write_text("window.STEAM_INSIGHTS_DATA = " + compact + ";\n", encoding="utf-8")
    (output / "dashboard.json").write_text(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(f"Dashboard ready: {len(analysis):,} applications, {len(model_data):,} modeled, {len(compact):,} JSON characters")


if __name__ == "__main__":
    main()
