#!/usr/bin/env python3
"""
Offline local simulation for Gemini OCR flow:
- fetch models (mocked)
- pick model
- send prompt + image bytes (mocked response)
- decode structured JSON and extract records
"""

from __future__ import annotations

import argparse
import hashlib
import json
import pathlib
import re


def mock_list_models() -> list[dict]:
    return [
        {
            "name": "models/gemini-2.0-flash",
            "displayName": "Gemini 2.0 Flash",
            "supportedGenerationMethods": ["generateContent"],
        },
        {
            "name": "models/gemini-1.5-flash",
            "displayName": "Gemini 1.5 Flash",
            "supportedGenerationMethods": ["generateContent"],
        },
        {
            "name": "models/gemini-1.5-pro",
            "displayName": "Gemini 1.5 Pro",
            "supportedGenerationMethods": ["generateContent"],
        },
    ]


def pick_model(models: list[dict]) -> str:
    usable = [
        m
        for m in models
        if "generateContent" in m.get("supportedGenerationMethods", [])
    ]
    usable.sort(
        key=lambda m: (
            "2.0" in m.get("name", "").lower(),
            "flash" in m.get("name", "").lower(),
            m.get("name", ""),
        ),
        reverse=True,
    )
    return usable[0]["name"].replace("models/", "")


def mock_generate_with_image(model: str, image_path: pathlib.Path) -> str:
    digest = hashlib.sha1(image_path.read_bytes()).hexdigest()[:10]
    payload = {
        "plain_text": "患者: 张三\n日期: 2026-03-28\n主诉: 咳嗽三天",
        "table_markdown": "| 项目 | 结果 |\n|---|---|\n| 白细胞 | 7.3 |\n| 血红蛋白 | 131 |",
        "meta": {"model": model, "image_sha1": digest},
    }
    return json.dumps(payload, ensure_ascii=False)


def parse_structured(text: str) -> dict:
    data = json.loads(text)
    plain = str(data.get("plain_text", "")).strip()
    table = str(data.get("table_markdown", "")).strip()

    fields = {}
    for line in plain.splitlines():
        m = re.match(r"^([^:：]{1,30})[:：]\s*(.+)$", line.strip())
        if m:
            fields[m.group(1).strip()] = m.group(2).strip()

    return {
        "fields": fields,
        "table_markdown": table,
        "meta": data.get("meta", {}),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", required=True, help="local image path")
    args = parser.parse_args()

    image = pathlib.Path(args.image).expanduser().resolve()
    if not image.exists():
        raise FileNotFoundError(f"image not found: {image}")

    models = mock_list_models()
    print("fetched_models=")
    print(
        json.dumps(
            [m["name"].replace("models/", "") for m in models],
            ensure_ascii=False,
            indent=2,
        )
    )

    model = pick_model(models)
    raw = mock_generate_with_image(model, image)
    parsed = parse_structured(raw)

    print(f"picked_model={model}")
    print("fields=")
    print(json.dumps(parsed["fields"], ensure_ascii=False, indent=2))
    print("table_markdown=")
    print(parsed["table_markdown"])
    print("meta=")
    print(json.dumps(parsed["meta"], ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
