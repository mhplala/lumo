"""
Generate Remotion props.json from highlights.json + transcript.jsonl.

Reads the same clip list as make_tiktok.py CLIPS, maps each to a highlight,
pulls ASR text for that time range, and outputs props.json for Remotion.
"""

import json
import os

HIGHLIGHTS = "highlights.json"
TRANSCRIPT = "transcript.jsonl"
FPS = 30

CLIPS = [
    (998, 4),
    (28, 3),
    (167, 4),
    (1150, 4),
    (500, 3),
    (1013, 3),
    (1533, 4),
    (1537, 3),
    (1687, 4),
    (1696, 3),
    (1704, 4),
    (1756, 5),
]

ANIM_MAP = {
    "dance": "slam",
    "climax": "slam",
    "entrance": "slide",
    "reaction": "spring",
    "comedy": "spring",
    "product": "spring",
    "game": "slam",
    "unknown": "spring",
}

POP_INDICATORS = {
    "!", "?", "WILD", "ENERGY", "DANCE", "BATTLE", "HERE",
    "WOW", "FIRE", "GO", "YES", "STOP", "MORE",
    "尖叫", "沸腾", "燃", "起立", "欢呼", "爆", "疯",
}


def load_transcript():
    transcript = {}
    if not os.path.exists(TRANSCRIPT):
        return transcript
    with open(TRANSCRIPT) as f:
        for line in f:
            rec = json.loads(line)
            if rec.get("asr_text", "").strip():
                transcript[rec["time_sec"]] = rec["asr_text"]
    return transcript


def find_highlight(start_sec, highlights, used_ids=None, max_dist_sec=30):
    """Return the closest highlight within max_dist_sec seconds of start_sec,
    skipping highlights already used (dedupe). Returns None when no match
    — caller must derive a title/type from ASR or skip the overlay entirely.
    Previously this function fabricated {"hook": "Highlight moment"} on miss
    which silently leaked fake data into props.json.
    """
    used_ids = used_ids or set()
    best = None
    best_dist = max_dist_sec + 1
    best_id = None
    for i, h in enumerate(highlights):
        if i in used_ids:
            continue
        dist = abs(h["start_sec"] - start_sec)
        if dist < best_dist:
            best_dist = dist
            best = h
            best_id = i
    if best is None or best_dist > max_dist_sec:
        return None, None
    return best, best_id


_CJK_RE = __import__("re").compile(r"[\u3400-\u9FFF\uF900-\uFAFF]")


def tokenize_words(text):
    """Tokenize for karaoke/animation.

    - Text containing CJK is split per-character (plus any attached Latin/digit
      run, so \"QD\" and \"OLED\" stay whole).
    - Plain ASCII falls back to whitespace split.
    """
    if _CJK_RE.search(text):
        tokens = []
        i = 0
        while i < len(text):
            c = text[i]
            if c.isspace():
                i += 1
                continue
            if _CJK_RE.match(c):
                tokens.append({"text": c, "isPop": False})
                i += 1
            else:
                j = i
                while j < len(text) and not text[j].isspace() and not _CJK_RE.match(text[j]):
                    j += 1
                chunk = text[i:j]
                is_pop = any(ind in chunk.upper() for ind in POP_INDICATORS)
                tokens.append({"text": chunk, "isPop": is_pop})
                i = j
        return tokens

    words = text.split()
    return [{"text": w, "isPop": any(ind in w.upper() for ind in POP_INDICATORS)} for w in words]


def get_asr_for_range(transcript, start_sec, duration):
    texts = []
    for t in range(start_sec, start_sec + duration + 1):
        if t in transcript:
            texts.append(transcript[t])
    combined = " ".join(texts).strip()
    if not combined:
        return []
    return tokenize_words(combined)


def _normalize_clips(raw):
    """Accept list of dicts ({'start','end','hook','role',...}) or (start,dur) tuples.
    Return list of dicts with: start_sec, dur_sec, hook, role, score — preserving
    user-provided fields so the text-first flow uses the user's chosen text."""
    out = []
    for c in raw:
        if isinstance(c, dict):
            start = int(round(float(c["start"])))
            end = int(round(float(c.get("end", start + c.get("duration", 1)))))
            out.append({
                "start_sec": start,
                "dur_sec": max(1, end - start),
                "hook": (c.get("hook") or "").strip(),
                "role": c.get("role") or "",
                "score": float(c.get("score", 0) or 0),
            })
        else:
            out.append({
                "start_sec": int(c[0]),
                "dur_sec": int(c[1]),
                "hook": "",
                "role": "",
                "score": 0.0,
            })
    return out


def resolve_clips():
    """Source of clips, in priority order:
      1. editor_clips.json — saved by the Lumo Editor (text-first flow).
      2. Module-level CLIPS constant — legacy/dev fallback (opt-in only via
         LUMO_USE_HARDCODED_CLIPS=1). We don't fall back silently, because
         that made /tasks/render with an empty clip list appear to succeed
         while actually rendering a stale 12-clip demo.
    """
    path = "editor_clips.json"
    if os.path.exists(path):
        try:
            with open(path, encoding="utf-8") as f:
                raw = json.load(f)
            clips = raw if isinstance(raw, list) else raw.get("clips", [])
            norm = _normalize_clips(clips)
            if norm:
                print(f"[generate_props] using {len(norm)} clips from editor_clips.json")
                return norm
            raise SystemExit(
                "[generate_props] editor_clips.json is empty — nothing to render. "
                "Save clips from the editor (or the /tasks/render request) before rendering."
            )
        except SystemExit:
            raise
        except Exception as e:
            raise SystemExit(f"[generate_props] editor_clips.json unreadable: {e}")
    if os.environ.get("LUMO_USE_HARDCODED_CLIPS") == "1":
        print(f"[generate_props] LUMO_USE_HARDCODED_CLIPS=1 → using CLIPS ({len(CLIPS)} entries)")
        return _normalize_clips(CLIPS)
    raise SystemExit(
        "[generate_props] editor_clips.json not found. Save clips first, "
        "or set LUMO_USE_HARDCODED_CLIPS=1 to use the dev fallback."
    )


def build_props(clips=None):
    """Build the props dict. Writes props.json and returns the dict."""
    if clips is None:
        clips = resolve_clips()
    else:
        clips = _normalize_clips(clips)

    with open(HIGHLIGHTS) as f:
        data = json.load(f)
    highlights = data["highlights"]
    transcript = load_transcript()

    segments = []
    frame_offset = 0
    used_highlight_ids = set()

    for clip in clips:
        clip_start = clip["start_sec"]
        clip_dur = clip["dur_sec"]
        dur_frames = clip_dur * FPS

        # Text-first: if the clip already carries a hook (saved by Editor), use it verbatim.
        # Otherwise fall back to matching the nearest unused highlight, then ASR.
        if clip["hook"]:
            hook_text = clip["hook"]
            h = None
            h_id = None
        else:
            h, h_id = find_highlight(clip_start, highlights, used_ids=used_highlight_ids)
            if h_id is not None:
                used_highlight_ids.add(h_id)
            if h is not None:
                hook_text = h.get("hook") or ""
            else:
                asr_text = " ".join(
                    transcript.get(t, "") for t in range(clip_start, clip_start + clip_dur + 1)
                ).strip()
                hook_text = asr_text[:24] if asr_text else ""
        # Title: for CJK split into short phrases by punctuation; for ASCII split by whitespace.
        if _CJK_RE.search(hook_text):
            phrases = __import__("re").split(r"[，,。.！!？?\s]+", hook_text)
            phrases = [p for p in phrases if p]
            if len(phrases) > 4:
                phrases = phrases[:4]
            title_text = " ".join(phrases)  # joined with single space so TS splitter sees them
        else:
            title_words = hook_text.replace("！", "!").replace("，", " ").split()
            if len(title_words) > 6:
                title_words = title_words[:6]
            title_text = " ".join(title_words)

        # Prefer clip-level role (user's choice in Editor); fall back to highlight type.
        clip_type = clip["role"] or (h.get("type", "unknown") if h is not None else "unknown")
        anim = ANIM_MAP.get(clip_type, "spring")

        asr_words = get_asr_for_range(transcript, clip_start, clip_dur)
        captions = []
        if asr_words:
            # startFrame is LOCAL to the <Sequence> this caption renders inside
            # (useCurrentFrame() there is already segment-relative).
            captions.append({
                "startFrame": 10,
                "durationFrames": dur_frames - 15,
                "words": asr_words,
            })

        stickers = []
        type_label = clip_type.upper() if clip_type else "UNKNOWN"
        if type_label and type_label != "UNKNOWN":
            stickers.append(type_label)
        score = int(clip["score"]) if clip["score"] else (int(h.get("score", 0)) if h is not None else 0)
        if score >= 8:
            stickers.append(f"SCORE {score}/10")

        segments.append({
            "startFrame": frame_offset,
            "durationFrames": dur_frames,
            "type": clip_type,
            "score": score,
            "title": {"text": title_text, "animation": anim},
            "captions": captions,
            "stickers": stickers,
        })

        frame_offset += dur_frames

    total_frames = frame_offset

    # videoSrc: prefer the Remotion public copy if it already exists (so running
    # `npx remotion preview` or regenerating props stand-alone gives a playable
    # preview). Falls back to the sibling flower_joined.mp4, else empty.
    from pathlib import Path as _P
    _remotion = _P("flower-text/public/flower_joined.mp4")
    _sibling = _P("flower_joined.mp4")
    if _remotion.exists():
        video_src = "flower_joined.mp4"  # relative to flower-text/public
    elif _sibling.exists():
        video_src = str(_sibling)
    else:
        video_src = ""

    props = {
        "fps": FPS,
        "width": 1080,
        "height": 1920,
        "totalDurationFrames": total_frames,
        "videoSrc": video_src,
        "segments": segments,
    }

    with open("props.json", "w") as f:
        json.dump(props, f, ensure_ascii=False, indent=2)

    print(f"Generated props.json: {len(segments)} segments, {total_frames} frames ({total_frames/FPS:.1f}s)")
    return props


def main():
    build_props()


if __name__ == "__main__":
    main()
