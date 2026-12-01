#!/usr/bin/env python3
"""Fetch the live OpenRouter catalog and print the candidates for postpilot's purposes.

Stdlib only. Mirrors what the app does (MODEL-17 / MODEL-50): the same endpoint and
modality query, `:batch` variants dropped. The text purposes list text-output models; the
썸네일 purpose (image-generation, MODEL-14 / THUMB-9) lists image-output models that also take
an input image and are served on /api/v1/chat/completions or /api/v1/images (MODEL-103), every
provider: the app calls chat completions when the model has it and the images endpoint otherwise;
a model on neither is not listed.

  python3 openrouter_models.py                       # the four stage purposes, last 180 days + every :free
  python3 openrouter_models.py --purpose writing     # one purpose
  python3 openrouter_models.py --purpose video-generation   # no stage yet: only when asked
  python3 openrouter_models.py --days 365            # widen the recency window
  python3 openrouter_models.py --all-providers       # text purposes: not just the featured ones
  python3 openrouter_models.py --json out.json       # also save the raw document

Text flags: V vision(image input) · M video input · R reasoning param · S structured_outputs.
Text prices are USD per million tokens.
Image rows: prompt and img_out (output image tokens) are USD per million tokens; img_in is a
separate USD fee per input image when the model charges one; hold is the USD one run reserves
(usage.ImageCallMicrousd: 30 000 prompt tokens + 6 000 completion tokens at the larger of
completion and img_out + 2 input images); T = also answers in text, so 모델 관리's price column
and /ai-models still show its text pair.
"""
import argparse
import datetime as dt
import json
import os
import subprocess
import sys
import urllib.request

URL = "https://openrouter.ai/api/v1/models?output_modalities=text,image,video"
FEATURED = ["openai", "anthropic", "google", "x-ai", "deepseek", "qwen", "z-ai",
            "moonshotai", "minimax", "meta", "mistralai", "nvidia", "thinkingmachines"]
PURPOSES = ["photo-analysis", "style-analysis", "writing", "image-generation"]
ON_REQUEST = ["video-generation"]  # no stage consumes it yet (MODEL-14)
TEXT_PURPOSES = {"photo-analysis", "style-analysis", "writing"}
CHAT_ENDPOINT = "/api/v1/chat/completions"
IMAGES_ENDPOINT = "/api/v1/images"
HOLD_PROMPT, HOLD_COMPLETION, HOLD_IMAGES = 30_000, 6_000, 2  # usage.holdInputTokens, thumbnail.Run*


def fetch(timeout=30):
    req = urllib.request.Request(URL, headers={"User-Agent": "postpilot-recomend-models/1"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)["data"]


def price(p, key):
    try:
        return float(p.get(key) or 0) * 1e6
    except (TypeError, ValueError):
        return 0.0


def route(m):
    """MODEL-18: no `endpoints` = chat-only; chat first, images otherwise, None = neither."""
    if "endpoints" not in m:
        return "chat"
    eps = m.get("endpoints") or []
    if CHAT_ENDPOINT in eps:
        return "chat"
    return "images" if IMAGES_ENDPOINT in eps else None


def row(m):
    a = m.get("architecture") or {}
    sp = set(m.get("supported_parameters") or [])
    p = m.get("pricing") or {}
    out_mod = a.get("output_modalities") or []
    try:
        img_in = float(p.get("image") or 0)
    except (TypeError, ValueError):
        img_in = 0.0
    return {
        "id": m["id"],
        "provider": m["id"].split("/")[0],
        "created": dt.date.fromtimestamp(m.get("created") or 0),
        "in": price(p, "prompt"),
        "out": price(p, "completion"),
        "free": m["id"].endswith(":free"),
        "vision": "image" in (a.get("input_modalities") or []),
        "video": "video" in (a.get("input_modalities") or []),
        "text_out": "text" in out_mod,
        "image_out": "image" in out_mod,
        "video_out": "video" in out_mod,
        "img_out": price(p, "image_output"),
        "img_in": img_in,
        "priced": any(price(p, k) for k in p if k != "web_search"),
        "route": route(m),
        "reasoning": bool(sp & {"reasoning", "include_reasoning"}),
        "structured": "structured_outputs" in sp,
        "ctx": m.get("context_length") or 0,
        "max_out": (m.get("top_provider") or {}).get("max_completion_tokens") or 0,
        "expires": m.get("expiration_date"),
        "desc": (m.get("description") or "").replace("\n", " ")[:90],
    }


def eligible(r, purpose):
    if purpose == "image-generation":
        # Registration needs image output; the 썸네일 stage also needs an input image (THUMB-9).
        # openrouter/* routers publish no price, so the stage could never quote them.
                return r["image_out"] and r["vision"] and r["route"] is not None and r["provider"] != "openrouter"
    if purpose == "video-generation":
        return r["video_out"]
    if not r["text_out"]:
        return False
    if purpose == "photo-analysis":
        return r["vision"]
    return True  # the text purposes take any text model (MODEL-15)


def hold_usd(r):
    return (HOLD_PROMPT * r["in"] + HOLD_COMPLETION * max(r["out"], r["img_out"])) / 1e6 + HOLD_IMAGES * r["img_in"]


def fmt_image(r):
    flags = "T" if r["text_out"] else "-"
    fee = f" img_in=${r['img_in']:.4g}/장" if r["img_in"] else ""
    exp = f" exp={r['expires']}" if r["expires"] else ""
    return (f"{r['created']} {r['id']:52s} prompt={r['in']:7.3f} img_out={r['img_out']:8.3f}{fee} "
            f"hold=${hold_usd(r):.3f}/장 {r['route']} {flags}{exp}\n{'':11}{r['desc']}")


def fmt_video(r):
    priced = f"prompt={r['in']:7.3f} out={r['out']:8.3f}" if r["priced"] else "가격 미공개(prompt·completion 0)"
    return f"{r['created']} {r['id']:52s} {priced}\n{'':11}{r['desc']}"


def fmt(r, purpose):
    if purpose == "image-generation":
        return fmt_image(r)
    if purpose == "video-generation":
        return fmt_video(r)
    flags = "".join(c if ok else "-" for c, ok in (
        ("V", r["vision"]), ("M", r["video"]), ("R", r["reasoning"]), ("S", r["structured"])))
    exp = f" exp={r['expires']}" if r["expires"] else ""
    return (f"{r['created']} {r['id']:52s} in={r['in']:7.3f} out={r['out']:8.3f} {flags} "
            f"ctx={r['ctx']//1000:>5}k max_out={r['max_out']//1000:>4}k{exp}\n"
            f"{'':11}{r['desc']}")


def current_sets():
    """Say where the current recommendation sets live: they are DB rows now (MODEL-69), not yaml."""
    print("\n## 현재 추천 조합")
    print("  DB에 있다(MODEL-69). 모델 관리 `일괄 편집`의 내보내기(MODEL-55) 끝의 [recommendations] 섹션을 받아 비교한다.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--purpose", choices=PURPOSES + ON_REQUEST + ["all"], default="all",
                    help="all = the four stage purposes; video-generation only when named")
    ap.add_argument("--days", type=int, default=180, help="recency window for paid models (free ones always shown)")
    ap.add_argument("--all-providers", action="store_true",
                    help="text purposes: include every provider, not just the featured list (generation purposes always do)")
    ap.add_argument("--json", metavar="PATH", help="also save the raw OpenRouter document here")
    args = ap.parse_args()

    try:
        data = fetch()
    except Exception as e:  # noqa: BLE001
        print(f"fetch failed: {e}", file=sys.stderr)
        sys.exit(1)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump({"data": data}, f)

    rows = [row(m) for m in data if not m["id"].endswith(":batch")]

    since = dt.date.today() - dt.timedelta(days=args.days)
    today = dt.date.today().isoformat()
    count = lambda key: sum(1 for r in rows if r[key])
    print(f"# OpenRouter 모델 {len(rows)}개 (:batch 제외) — 텍스트 출력 {count('text_out')} · "
          f"이미지 출력 {count('image_out')} · 영상 출력 {count('video_out')} — {today}")
    print(f"# 유료는 {since} 이후 등록분, :free 는 전부.")
    print("# 텍스트 flags: V=vision M=video-in R=reasoning S=structured_outputs ($/1M 토큰)")
    print("# 이미지 열: prompt·img_out $/1M 토큰, img_in 입력 사진 장당 $, hold 한 장 예약 $, chat|images 앱이 부를 엔드포인트, T=텍스트도 출력")
    print(f"# 썸네일 후보는 chat/completions 또는 images 엔드포인트 모델 (둘 다 없는 {sum(1 for r in rows if r['image_out'] and r['route'] is None)}개 제외)\n")

    purposes = PURPOSES if args.purpose == "all" else [args.purpose]
    for purpose in purposes:
        cand = [r for r in rows if eligible(r, purpose)]
        free = sorted([r for r in cand if r["free"]], key=lambda r: r["created"], reverse=True)
        paid = [r for r in cand if not r["free"] and r["created"] >= since]
        if purpose in TEXT_PURPOSES and not args.all_providers:
            paid = [r for r in paid if r["provider"] in FEATURED]
        order = {p: i for i, p in enumerate(FEATURED)}
        paid.sort(key=lambda r: (order.get(r["provider"], len(FEATURED)), r["provider"], -r["created"].toordinal()))

        print(f"\n==================== {purpose} ({len(free)} free · {len(paid)} paid) ====================")
        print("\n--- :free ---")
        for r in free:
            print(fmt(r, purpose))
        cur = None
        for r in paid:
            if r["provider"] != cur:
                cur = r["provider"]
                print(f"\n--- {cur} ---")
            print(fmt(r, purpose))

    current_sets()


if __name__ == "__main__":
    main()
