#!/usr/bin/env python3
"""Recompute the calorie and macro totals in data/daily.csv from data/meals.csv.

按 meals.csv 重新汇总 daily.csv 里每天的热量和三大营养素。
睡眠列（bedtime, wake, sleep_h）和 note 原样保留；meals.csv 里有、daily.csv 里没有的日期会新增一行。

Usage / 用法:
    python3 tools/rebuild_daily.py            # 默认读写 data/ 目录
    python3 tools/rebuild_daily.py path/to/data
"""
import csv
import os
import sys
from datetime import datetime

DAILY_COLS = ["date", "kcal", "protein_g", "carb_g", "fat_g", "bedtime", "wake", "sleep_h", "note"]
SUM_COLS = ["kcal", "protein_g", "carb_g", "fat_g"]


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def sleep_hours(bed, wake):
    """'23:30', '07:00' -> 7.5 (crosses midnight when needed)."""
    try:
        b = datetime.strptime(bed, "%H:%M")
        w = datetime.strptime(wake, "%H:%M")
    except (TypeError, ValueError):
        return ""
    h = (w - b).total_seconds() / 3600
    if h <= 0:
        h += 24
    return round(h, 2)


def main(folder):
    meals_path = os.path.join(folder, "meals.csv")
    daily_path = os.path.join(folder, "daily.csv")
    totals = {}
    with open(meals_path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            day = totals.setdefault(row["date"], {c: 0.0 for c in SUM_COLS})
            for c in SUM_COLS:
                day[c] += num(row.get(c))
    days = {}
    if os.path.exists(daily_path):
        with open(daily_path, newline="", encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                days[row["date"]] = row
    for date, t in totals.items():
        row = days.setdefault(date, {c: "" for c in DAILY_COLS} | {"date": date})
        for c in SUM_COLS:
            row[c] = str(round(t[c]))
    for row in days.values():
        if not row.get("sleep_h") and row.get("bedtime") and row.get("wake"):
            row["sleep_h"] = str(sleep_hours(row["bedtime"], row["wake"]))
    with open(daily_path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=DAILY_COLS, extrasaction="ignore")
        w.writeheader()
        for date in sorted(days):
            w.writerow({c: days[date].get(c, "") for c in DAILY_COLS})
    print(f"daily.csv: {len(days)} days, totals rebuilt from {len(totals)} days of meals")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data"))
