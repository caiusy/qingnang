#!/usr/bin/env python3
"""
Local Gemini smoke test:
1) list available models
2) pick one usable model
3) run generateContent text ping
4) optional image OCR call
"""

from __future__ import annotations

import argparse
import base64
import json
import mimetypes
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request


BASES = [
    "https://generativelanguage.googleapis.com/v1beta",
    "https://generativelanguage.googleapis.com/v1",
]


def http_json(
    url: str,
    method: str = "GET",
    payload: dict | None = None,
    api_key: str | None = None,
) -> dict:
    data = None
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["x-goog-api-key"] = api_key

    if payload is not None:
        data = json.dumps(payload).encode("utf-8")

    req = urllib.request.Request(url=url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")
        try:
            parsed = json.loads(body) if body else {}
        except Exception:
            parsed = {"error": {"message": body or str(e)}}
        raise RuntimeError(
            f"HTTP {e.code}: {parsed.get('error', {}).get('message', body)}"
        )
    except urllib.error.URLError as e:
        raise RuntimeError(f"Network error: {e}")


def list_models(api_key: str) -> tuple[str, list[dict]]:
    last_error = None
    for base in BASES:
        url = f"{base}/models"
        try:
            payload = http_json(url, method="GET", api_key=api_key)
            models = payload.get("models", [])
            return base, models
        except Exception as e:
            last_error = e
    raise RuntimeError(f"Failed to list models on all API versions: {last_error}")


def filter_usable_models(models: list[dict]) -> list[dict]:
    usable = []
    for m in models:
        methods = m.get("supportedGenerationMethods", []) or []
        name = str(m.get("name", ""))
        if "generateContent" in methods and "gemini" in name.lower():
            usable.append(m)
    return usable


def rank_model_name(name: str) -> tuple[int, int]:
    n = name.lower()
    tier = 0
    if "flash" in n:
        tier = 3
    elif "pro" in n:
        tier = 2
    elif "gemini" in n:
        tier = 1
    return (tier, len(name))


def pick_model(usable: list[dict]) -> dict:
    if not usable:
        raise RuntimeError("No usable Gemini models found")
    return sorted(
        usable, key=lambda m: rank_model_name(str(m.get("name", ""))), reverse=True
    )[0]


def call_generate_text(base: str, api_key: str, model_name: str) -> dict:
    short_name = model_name.replace("models/", "")
    url = f"{base}/models/{urllib.parse.quote(short_name, safe='')}:generateContent"
    payload = {
        "contents": [{"role": "user", "parts": [{"text": "Reply with exactly: OK"}]}],
        "generationConfig": {"temperature": 0},
    }
    return http_json(url, method="POST", payload=payload, api_key=api_key)


def call_generate_image_ocr(
    base: str, api_key: str, model_name: str, image_path: pathlib.Path
) -> dict:
    short_name = model_name.replace("models/", "")
    url = f"{base}/models/{urllib.parse.quote(short_name, safe='')}:generateContent"

    mime, _ = mimetypes.guess_type(str(image_path))
    mime = mime or "image/jpeg"
    image_b64 = base64.b64encode(image_path.read_bytes()).decode("ascii")

    prompt = (
        "You are an OCR extraction engine. "
        "Extract text from this medical image. "
        "If there is a table, output complete markdown table. "
        'Return STRICT JSON only: {"plain_text":"...","table_markdown":"..."}.'
    )

    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": prompt},
                    {"inlineData": {"mimeType": mime, "data": image_b64}},
                ],
            }
        ],
        "generationConfig": {"temperature": 0},
    }
    return http_json(url, method="POST", payload=payload, api_key=api_key)


def first_text(payload: dict) -> str:
    cands = payload.get("candidates", []) or []
    if not cands:
        return ""
    parts = cands[0].get("content", {}).get("parts", []) or []
    return "\n".join(str(p.get("text", "")) for p in parts if p.get("text")).strip()


def parse_structured(raw_text: str) -> dict:
    text = raw_text.strip()
    if text.startswith("```"):
        text = text.strip("`")
        text = text.replace("json", "", 1).strip()

    data = json.loads(text)
    plain = str(data.get("plain_text", "")).strip()
    table = str(data.get("table_markdown", "")).strip()

    fields = {}
    for line in plain.splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
        elif "：" in line:
            k, v = line.split("：", 1)
        else:
            continue
        key = k.strip()
        value = v.strip()
        if key and value:
            fields[key] = value

    return {
        "fields": fields,
        "table_markdown": table,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Gemini model + OCR smoke test")
    parser.add_argument("--api-key", required=True, help="Gemini API key")
    parser.add_argument("--image", help="Optional local image path for OCR test")
    args = parser.parse_args()

    base, models = list_models(args.api_key)
    usable = filter_usable_models(models)
    picked = pick_model(usable)
    model_name = str(picked.get("name", ""))

    print(f"API base: {base}")
    print(f"Usable model count: {len(usable)}")
    preview_models = [
        str(m.get("name", "")).replace("models/", "") for m in usable[:12]
    ]
    print(f"Usable model preview: {preview_models}")
    print(f"Picked model: {model_name}")

    text_payload = call_generate_text(base, args.api_key, model_name)
    pong = first_text(text_payload)
    print(f"Text ping response: {pong}")

    if args.image:
        image_path = pathlib.Path(args.image).expanduser().resolve()
        if not image_path.exists():
            raise RuntimeError(f"Image not found: {image_path}")
        ocr_payload = call_generate_image_ocr(
            base, args.api_key, model_name, image_path
        )
        ocr_text = first_text(ocr_payload)
        print("OCR raw response:")
        print(ocr_text[:1200])
        try:
            structured = parse_structured(ocr_text)
            print("Parsed fields:")
            print(json.dumps(structured["fields"], ensure_ascii=False, indent=2))
            print("Parsed table_markdown:")
            print(structured["table_markdown"])
        except Exception as e:
            print(f"Structured parse failed: {e}")

    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
