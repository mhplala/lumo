"""
专业剪辑师视角的视频分析 Harness。

设计思路：
1. Prompt：让模型扮演专业剪辑师，只标注真正值得剪的高光时刻，输出 JSON
2. 上下文增强：把 ASR 转录文本喂给模型，辅助判断
3. 后处理：校验时间戳、合并相邻片段、去重、按评分排序
4. 输出：结构化 JSON → 可直接驱动 ffmpeg 剪辑
"""

import os
import json
import subprocess
import base64
import math
import re
from openai import OpenAI

INPUT = "live_room_video.mp4"
TRANSCRIPT = "transcript.jsonl"
API_KEY = os.getenv("DASHSCOPE_API_KEY", "sk-b17a8e21e7704a0b876c9cec83c33f19")
SEGMENT_DURATION = 120  # 秒
MAX_FILE_MB = 5

# ── Prompt 设计 ──────────────────────────────────────────────

SYSTEM_PROMPT = """你是一位有 10 年经验的短视频剪辑师，专门做直播精彩片段混剪。

你的剪辑哲学：
- 宁缺毋滥：一段 30 分钟直播，最终只选 3-5 个真正的"高光时刻"
- 节奏感：好的片段有明确的"起-承-转"，不是匀速流水账
- 视觉冲击力：动作幅度大、人物表情生动、群体反应强烈的瞬间
- 音频能量：欢呼声、掌声、音乐节奏变化是重要信号
- 情绪反差：安静→爆发的转折比持续热闹更有剪辑价值

你的任务：
分析这段视频片段，找出真正值得剪辑的高光时刻。不是所有互动都值得剪——只标注那些放到抖音/TikTok 上能让人停下来看的瞬间。

严格按以下 JSON 格式输出，不要输出任何其他内容：
```json
{
  "segment_summary": "这段视频整体内容的一句话概括",
  "energy_level": "low/medium/high（这段视频的整体能量水平）",
  "highlights": [
    {
      "start": "MM:SS",
      "end": "MM:SS",
      "score": 8,
      "type": "dance|product|reaction|comedy|entrance|climax",
      "hook": "一句话说明为什么这个片段能抓住观众（抖音文案风格）",
      "visual_description": "画面中具体发生了什么（客观描述，不要用模板化语言）",
      "audio_cue": "这个时刻的音频特征（欢呼/安静/音乐变化/说话内容）",
      "edit_note": "剪辑建议（入点/出点选择理由、转场建议）"
    }
  ],
  "skip_reason": "如果这段没有高光时刻，说明为什么（可选）"
}
```

评分标准（1-10）：
- 9-10: 炸场时刻，必剪。群体起立欢呼、超高能舞蹈、出人意料的反转
- 7-8: 优质片段。有明确的视觉焦点和观众反应，节奏感好
- 5-6: 还行但不突出。常规互动、普通展示，可剪可不剪
- 1-4: 不值得剪。过渡段、重复内容、节奏平淡

只输出 score ≥ 6 的片段。如果这段视频整体平淡，highlights 可以为空数组。"""


def get_duration(path):
    probe = subprocess.run(
        ["ffprobe", "-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        capture_output=True, text=True
    )
    return float(probe.stdout.strip())


def load_transcript(path, start_sec, end_sec):
    """加载指定时间范围的 ASR 转录文本"""
    lines = []
    if not os.path.exists(path):
        return ""
    with open(path) as f:
        for line in f:
            rec = json.loads(line)
            t = rec["time_sec"]
            if start_sec <= t < end_sec and rec.get("asr_text", "").strip():
                lines.append(f"[{rec['time_str']}] {rec['asr_text']}")
    if not lines:
        return "（这段时间无语音内容）"
    return "\n".join(lines)


def compress_segment(input_path, output_path, start, duration, max_mb):
    target_bitrate = int(max_mb * 8 * 1024 / duration * 0.85)
    cmd = [
        "ffmpeg", "-y",
        "-ss", str(start), "-i", input_path, "-t", str(duration),
        "-vf", "scale=360:-2",
        "-c:v", "libx264", "-preset", "fast", "-b:v", f"{target_bitrate}k",
        "-c:a", "aac", "-b:a", "48k", "-ac", "1",
        output_path
    ]
    subprocess.run(cmd, capture_output=True, text=True, check=True)
    return os.path.getsize(output_path) / 1024 / 1024


def analyze_segment(client, video_path, seg_index, start_offset, transcript_text):
    """发送视频 + ASR 上下文给模型"""
    with open(video_path, "rb") as f:
        video_b64 = base64.b64encode(f.read()).decode("utf-8")

    mm, ss = divmod(int(start_offset), 60)

    user_prompt = f"""这是一段直播视频的第 {seg_index + 1} 段。
在原始视频中的时间范围：{mm:02d}:{ss:02d} 开始。

所有时间戳请使用原始视频的绝对时间（即加上偏移 {mm:02d}:{ss:02d}）。

以下是这段时间范围内的语音转录（ASR），供你参考音频内容：
---
{transcript_text}
---

请以专业剪辑师的视角分析这段视频，只输出 JSON。"""

    completion = client.chat.completions.create(
        model="qwen3-omni-flash",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "video_url", "video_url": {"url": f"data:video/mp4;base64,{video_b64}"}},
                    {"type": "text", "text": user_prompt},
                ],
            },
        ],
        modalities=["text"],
        stream=True,
        stream_options={"include_usage": True},
    )

    result = ""
    for chunk in completion:
        if chunk.choices and chunk.choices[0].delta.content:
            result += chunk.choices[0].delta.content
    return result


# ── 后处理 Harness ──────────────────────────────────────────

def parse_time(t):
    """MM:SS → 秒数"""
    parts = t.replace("：", ":").strip().split(":")
    if len(parts) == 3:  # HH:MM:SS
        return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
    elif len(parts) == 2:  # MM:SS
        return int(parts[0]) * 60 + int(parts[1])
    return 0


def extract_json(raw_text):
    """从模型输出中提取 JSON（可能包含 markdown code block）"""
    # 去掉 ```json ... ``` 包裹
    m = re.search(r'```(?:json)?\s*\n?(.*?)\n?```', raw_text, re.DOTALL)
    if m:
        raw_text = m.group(1)
    # 尝试找 { ... } 块
    m = re.search(r'\{.*\}', raw_text, re.DOTALL)
    if m:
        try:
            return json.loads(m.group(0))
        except json.JSONDecodeError:
            pass
    return None


def normalize_highlights(all_raw_results):
    """后处理：校验、去重、合并、排序"""
    all_highlights = []

    for seg_idx, raw in enumerate(all_raw_results):
        data = extract_json(raw)
        if not data:
            print(f"  ⚠ 第 {seg_idx + 1} 段 JSON 解析失败，跳过")
            continue

        summary = data.get("segment_summary", "")
        energy = data.get("energy_level", "unknown")
        print(f"  段 {seg_idx + 1}: [{energy}] {summary}")

        for h in data.get("highlights", []):
            start_sec = parse_time(h.get("start", "0:00"))
            end_sec = parse_time(h.get("end", "0:00"))
            score = h.get("score", 0)

            # 校验
            if end_sec <= start_sec:
                continue
            if score < 6:
                continue
            if end_sec - start_sec > 60:  # 单片段不超过 60 秒
                end_sec = start_sec + 60

            all_highlights.append({
                "start_sec": start_sec,
                "end_sec": end_sec,
                "duration": end_sec - start_sec,
                "score": score,
                "type": h.get("type", "unknown"),
                "hook": h.get("hook", ""),
                "visual": h.get("visual_description", ""),
                "audio": h.get("audio_cue", ""),
                "edit_note": h.get("edit_note", ""),
            })

    # 按评分降序
    all_highlights.sort(key=lambda x: (-x["score"], x["start_sec"]))

    # 合并重叠片段（同一时间段被多次标注）
    merged = []
    for h in all_highlights:
        overlaps = False
        for m in merged:
            if h["start_sec"] < m["end_sec"] and h["end_sec"] > m["start_sec"]:
                # 保留评分更高的
                if h["score"] > m["score"]:
                    m.update(h)
                overlaps = True
                break
        if not overlaps:
            merged.append(h.copy())

    # 最终按时间顺序排列
    merged.sort(key=lambda x: x["start_sec"])
    return merged


def format_time(sec):
    mm, ss = divmod(int(sec), 60)
    return f"{mm:02d}:{ss:02d}"


# ── 主流程 ───────────────────────────────────────────────────

def main():
    total_duration = get_duration(INPUT)
    num_segments = math.ceil(total_duration / SEGMENT_DURATION)
    print(f"视频: {total_duration:.0f}s ({total_duration/60:.1f}分钟), 分 {num_segments} 段\n")

    client = OpenAI(api_key=API_KEY, base_url="https://dashscope.aliyuncs.com/compatible-mode/v1")
    all_raw = []

    for i in range(num_segments):
        start = i * SEGMENT_DURATION
        dur = min(SEGMENT_DURATION, total_duration - start)
        end = start + dur
        mm, ss = divmod(int(start), 60)

        print(f"{'─'*50}")
        print(f"段 {i+1}/{num_segments}: {format_time(start)} ~ {format_time(end)}")

        # 压缩
        seg_path = f"/tmp/seg_{i:02d}.mp4"
        size = compress_segment(INPUT, seg_path, start, dur, MAX_FILE_MB)
        print(f"  视频: {size:.1f}MB", end="")

        # 加载 ASR
        transcript = load_transcript(TRANSCRIPT, start, end)
        asr_lines = len([l for l in transcript.split("\n") if l.startswith("[")])
        print(f"  ASR: {asr_lines} 条")

        # 分析
        raw = analyze_segment(client, seg_path, i, start, transcript)
        all_raw.append(raw)
        os.remove(seg_path)

        # 即时反馈
        data = extract_json(raw)
        if data:
            n = len(data.get("highlights", []))
            energy = data.get("energy_level", "?")
            print(f"  → [{energy}] {n} 个高光")
        else:
            print(f"  → JSON 解析失败")
            print(f"  原始输出: {raw[:200]}")

    # ── 后处理 ───────────────────────────────────────────────
    print(f"\n{'═'*50}")
    print("后处理：校验 + 合并 + 排序")
    print(f"{'═'*50}")

    highlights = normalize_highlights(all_raw)

    print(f"\n{'═'*50}")
    print(f"最终精选：{len(highlights)} 个高光片段")
    print(f"{'═'*50}\n")

    total_highlight_dur = 0
    for i, h in enumerate(highlights):
        total_highlight_dur += h["duration"]
        print(f"  #{i+1} [{format_time(h['start_sec'])} - {format_time(h['end_sec'])}] "
              f"⭐{h['score']} ({h['type']})")
        print(f"     🎬 {h['hook']}")
        print(f"     📝 {h['edit_note']}")
        print()

    print(f"总高光时长: {total_highlight_dur}s / 原始 {total_duration:.0f}s "
          f"(精选率 {total_highlight_dur/total_duration*100:.1f}%)")

    # ── 保存结果 ──────────────────────────────────────────────

    # 1. 完整 JSON（供程序使用）
    output = {
        "source": INPUT,
        "total_duration": total_duration,
        "highlights": highlights,
        "total_highlight_duration": total_highlight_dur,
        "select_ratio": round(total_highlight_dur / total_duration, 3),
    }
    with open("highlights.json", "w") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    # 2. 剪辑用的 clips 列表（可直接给 edit_video.py）
    clips = [(h["start_sec"], h["duration"], h["hook"]) for h in highlights]
    print(f"\n剪辑参数 (可直接用于 edit_video.py):")
    print(f"clips = {json.dumps(clips, ensure_ascii=False, indent=4)}")

    # 3. 保存原始模型输出（调试用）
    with open("qwen_omni_raw.json", "w") as f:
        json.dump([{"segment": i, "raw": r} for i, r in enumerate(all_raw)], f, ensure_ascii=False, indent=2)

    print(f"\n结果已保存:")
    print(f"  highlights.json     — 结构化高光数据")
    print(f"  qwen_omni_raw.json  — 原始模型输出")


if __name__ == "__main__":
    main()
