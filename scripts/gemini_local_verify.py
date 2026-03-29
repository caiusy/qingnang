#!/usr/bin/env python3
"""
Reliable local Gemini verification using curl subprocess.
Flow:
1) list models
2) pick best model automatically
3) send text ping
4) send image + OCR prompt
5) parse structured output (fields/table)
"""

from __future__ import annotations

import argparse
import base64
import json
import mimetypes
import pathlib
import re
import subprocess
import tempfile


def run_curl(args: list[str], timeout: int = 120) -> dict:
    proc = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        raise RuntimeError(
            proc.stderr.strip() or f"curl failed with code {proc.returncode}"
        )
    body = proc.stdout.strip()
    if not body:
        return {}
    return json.loads(body)


def list_models(api_key: str) -> list[dict]:
    payload = run_curl(
        [
            "curl",
            "--max-time",
            "30",
            "-sS",
            "-H",
            f"x-goog-api-key: {api_key}",
            "https://generativelanguage.googleapis.com/v1beta/models",
        ]
    )
    if payload.get("error"):
        raise RuntimeError(payload["error"].get("message", "list models failed"))
    return payload.get("models", [])


def pick_best_model(models: list[dict]) -> str:
    usable = []
    for m in models:
        name = str(m.get("name", ""))
        methods = m.get("supportedGenerationMethods", []) or []
        n = name.lower()
        if "generateContent" not in methods or "gemini" not in n:
            continue
        # Exclude specialized variants that are not ideal for OCR text extraction
        if any(token in n for token in ["tts", "audio", "live", "computer-use"]):
            continue
        # Prefer general multimodal generation models
        usable.append(name.replace("models/", ""))

    if not usable:
        raise RuntimeError("no usable Gemini models")

    def score(model: str) -> tuple[int, int]:
        n = model.lower()
        if n == "gemini-2.5-pro":
            return (8, len(model))
        if "gemini-pro-latest" in n:
            return (7, len(model))
        if "gemini-2.5-pro" in n:
            return (6, len(model))
        if "gemini-3" in n and "pro" in n:
            return (5, len(model))
        if "pro" in n:
            return (4, len(model))
        if "gemini-2.5-flash" in n:
            return (3, len(model))
        if "flash" in n:
            return (2, len(model))
        return (1, len(model))

    usable.sort(key=score, reverse=True)
    return usable[0]


def call_generate(api_key: str, model: str, payload: dict, timeout: int = 180) -> dict:
    with tempfile.NamedTemporaryFile(
        "w", suffix=".json", delete=False, encoding="utf-8"
    ) as f:
        json.dump(payload, f, ensure_ascii=False)
        payload_path = f.name

    data = run_curl(
        [
            "curl",
            "--max-time",
            str(timeout),
            "-sS",
            "-H",
            f"x-goog-api-key: {api_key}",
            "-H",
            "content-type: application/json",
            "-X",
            "POST",
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            "--data-binary",
            f"@{payload_path}",
        ],
        timeout=timeout + 10,
    )
    if data.get("error"):
        raise RuntimeError(data["error"].get("message", "generateContent failed"))
    return data


def first_text(resp: dict) -> str:
    candidates = resp.get("candidates", []) or []
    if not candidates:
        return ""
    parts = candidates[0].get("content", {}).get("parts", []) or []
    return "\n".join(str(p.get("text", "")) for p in parts if p.get("text")).strip()


def parse_structured(text: str) -> tuple[dict, str]:
    raw = text.strip()
    m = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", raw, re.I)
    if m:
        raw = m.group(1).strip()
    obj = json.loads(raw)
    plain = str(obj.get("plain_text") or "").strip()
    table = str(obj.get("table_markdown") or "").strip()

    fields = {}
    for line in plain.splitlines():
        kv = re.match(r"^([^:：]{1,40})[:：]\s*(.+)$", line.strip())
        if kv:
            fields[kv.group(1).strip()] = kv.group(2).strip()
    return fields, table


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--api-key", required=True)
    parser.add_argument("--image", required=True)
    args = parser.parse_args()

    image = pathlib.Path(args.image).expanduser().resolve()
    if not image.exists():
        raise FileNotFoundError(f"image not found: {image}")

    models = list_models(args.api_key)
    chosen = pick_best_model(models)
    print(f"chosen_model={chosen}")

    ping_payload = {
        "contents": [{"role": "user", "parts": [{"text": "Reply exactly OK"}]}],
        "generationConfig": {"temperature": 0},
    }
    ping = call_generate(args.api_key, chosen, ping_payload, timeout=60)
    print(f"ping={first_text(ping)}")

    mime = mimetypes.guess_type(str(image))[0] or "image/jpeg"
    image_b64 = base64.b64encode(image.read_bytes()).decode("ascii")
    prompt = (
        "You are an OCR engine for medical records. "
        "Correct orientation/perspective first. Ignore phone UI overlays. "
        "Extract all text. If table exists, output full markdown table. "
        'Return STRICT JSON only: {"plain_text":"...","table_markdown":"..."}.'
    )

    ocr_payload = {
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
    ocr = call_generate(args.api_key, chosen, ocr_payload, timeout=180)
    text = first_text(ocr)
    print("raw_response_snippet=")
    print(text[:1200])

    try:
        fields, table = parse_structured(text)
        print("parsed_fields=")
        print(json.dumps(fields, ensure_ascii=False, indent=2))
        print("parsed_table_markdown=")
        print(table if table else "<empty>")
    except Exception as e:
        print(f"parse_error={e}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
