"""
视频剪辑 Harness：分析 → 选片 → 剪辑 → 评测 → 迭代

闭环流程：
  Round 0: 读取 highlights.json（已由 qwen_omni_analyze.py 生成）
  Round 1: 智能选片 → ffmpeg 剪辑 → 发给 Qwen-Omni 评测
  Round 2: 根据评测反馈调整 → 重新剪辑 → 再评测
  ...直到评分达标或达到最大迭代次数
"""

import os
import json
import subprocess
import base64
import math
from openai import OpenAI

INPUT = "live_room_video.mp4"
HIGHLIGHTS_FILE = "highlights.json"
API_KEY = os.getenv("DASHSCOPE_API_KEY", "sk-b17a8e21e7704a0b876c9cec83c33f19")
MAX_ROUNDS = 3
TARGET_SCORE = 9.0      # 评测达到此分数即停止
TARGET_DURATION = 40     # 目标成片时长（秒）
MAX_DURATION = 55        # 最大成片时长
MIN_CLIP_DURATION = 3    # 最短片段（秒）

client = OpenAI(api_key=API_KEY, base_url="https://dashscope.aliyuncs.com/compatible-mode/v1")


# ═══════════════════════════════════════════════════════════════
# 1. 智能选片：不是简单取 top-N，而是构建叙事弧线
# ═══════════════════════════════════════════════════════════════

def select_clips(highlights, feedback=None):
    """
    从 highlights 中选片，构建一个有节奏感的短视频。

    选片策略：
    1. Hook（前 3 秒）：选最抓眼球的片段
    2. Build-up：2-3 个中等能量片段，类型多样
    3. Climax：最高能量的舞蹈/高潮片段
    4. Outro：一个有记忆点的收尾

    如果有评测反馈，据此调整选片。
    """
    if not highlights:
        return []

    # 按评分分层
    tier1 = [h for h in highlights if h["score"] >= 9]  # 必选
    tier2 = [h for h in highlights if h["score"] == 8]   # 优选
    tier3 = [h for h in highlights if h["score"] == 7]   # 备选

    # 如果有反馈，处理替换/删除
    remove_starts = set()
    add_types = []
    if feedback:
        for action in feedback.get("actions", []):
            if action.get("action") == "remove":
                remove_starts.add(action.get("start_sec", -1))
            elif action.get("action") == "add_more":
                add_types.append(action.get("type", ""))

        # 过滤掉被标记删除的
        tier1 = [h for h in tier1 if h["start_sec"] not in remove_starts]
        tier2 = [h for h in tier2 if h["start_sec"] not in remove_starts]
        tier3 = [h for h in tier3 if h["start_sec"] not in remove_starts]

    selected = []
    selected_starts = set()  # 用 start_sec 去重
    used_types = set()
    total_dur = 0

    def try_add(clip):
        nonlocal total_dur
        if clip["start_sec"] in selected_starts:
            return False
        dur = min(clip["duration"], 12)  # 单片段上限 12 秒
        dur = max(dur, MIN_CLIP_DURATION)
        if total_dur + dur > MAX_DURATION:
            return False
        selected.append({**clip, "use_duration": dur})
        selected_starts.add(clip["start_sec"])
        used_types.add(clip["type"])
        total_dur += dur
        return True

    # Step 1: Hook — 选一个 score 最高、视觉冲击力强的
    hook_candidates = sorted(
        tier1 + tier2,
        key=lambda x: (-x["score"], x["type"] in ("dance", "climax", "entrance"))
    )
    # 优先选 dance/climax/entrance 作为 hook
    hook_pref = [h for h in hook_candidates if h["type"] in ("dance", "climax", "entrance")]
    hook = hook_pref[0] if hook_pref else (hook_candidates[0] if hook_candidates else None)
    if hook:
        try_add(hook)

    # Step 2: Build-up — 按时间顺序选不同类型的片段
    remaining = sorted(
        [h for h in tier1 + tier2 + tier3 if h not in selected],
        key=lambda x: x["start_sec"]
    )

    # 优先补充反馈要求的类型
    for t in add_types:
        for h in remaining:
            if h["type"] == t and h not in selected:
                try_add(h)
                remaining = [r for r in remaining if r not in selected]
                break

    # 确保类型多样性
    type_order = ["reaction", "product", "comedy", "game", "entrance", "dance", "climax"]
    for t in type_order:
        if t in used_types:
            continue
        for h in remaining:
            if h["type"] == t and h not in selected:
                if try_add(h):
                    remaining = [r for r in remaining if r not in selected]
                    break

    # 填充到目标时长
    for h in remaining:
        if total_dur >= TARGET_DURATION:
            break
        if h not in selected:
            try_add(h)

    # Step 3: 排序 — Hook 在最前，其余按时间顺序
    if len(selected) > 1:
        hook_clip = selected[0]
        rest = sorted(selected[1:], key=lambda x: x["start_sec"])
        selected = [hook_clip] + rest

    return selected


# ═══════════════════════════════════════════════════════════════
# 2. 剪辑：ffmpeg 快剪 + 拼接
# ═══════════════════════════════════════════════════════════════

def cut_video(clips, output_path, round_num):
    """将选中的片段剪辑拼接"""
    print(f"\n  剪辑 {len(clips)} 个片段:")
    seg_files = []

    for i, clip in enumerate(clips):
        seg = f"/tmp/harness_seg_{round_num}_{i:03d}.mp4"
        seg_files.append(seg)
        start = clip["start_sec"]
        dur = clip["use_duration"]
        mm, ss = divmod(start, 60)
        print(f"    [{i+1}] {mm:02d}:{ss:02d} +{dur}s ⭐{clip['score']} ({clip['type']}) {clip['hook'][:30]}...")

        subprocess.run([
            "ffmpeg", "-y", "-ss", str(start), "-i", INPUT,
            "-t", str(dur),
            "-c:v", "libx264", "-preset", "fast", "-crf", "22",
            "-c:a", "aac", "-b:a", "128k",
            seg,
        ], capture_output=True, check=True)

    # concat
    concat_list = f"/tmp/harness_concat_{round_num}.txt"
    with open(concat_list, "w") as f:
        for seg in seg_files:
            f.write(f"file '{seg}'\n")

    subprocess.run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0",
        "-i", concat_list, "-c", "copy", output_path,
    ], capture_output=True, check=True)

    # 清理
    for seg in seg_files:
        os.remove(seg)
    os.remove(concat_list)

    # 信息
    probe = subprocess.run(
        ["ffprobe", "-v", "quiet", "-show_entries", "format=duration,size", "-of", "csv=p=0", output_path],
        capture_output=True, text=True,
    )
    duration, size = probe.stdout.strip().split(",")
    size_mb = int(size) / 1024 / 1024
    print(f"  → 成片: {float(duration):.1f}s, {size_mb:.1f}MB")
    return float(duration)


# ═══════════════════════════════════════════════════════════════
# 3. 评测：用 Qwen-Omni 当观众/评审
# ═══════════════════════════════════════════════════════════════

EVAL_PROMPT = """你是一位资深短视频平台（抖音/TikTok）的内容审核官和数据分析师。
你每天审核数千条视频，对"什么能火"有极其敏锐的直觉。

请从以下维度评测这个混剪视频（1-10 分）：

1. **hook_power**（前 3 秒钩子力）：开场是否能让用户停下滑动？
2. **pacing**（节奏感）：片段之间的切换是否流畅？节奏是否有变化？
3. **climax**（高潮设计）：是否有明确的情绪高潮？高潮是否在合适的位置？
4. **diversity**（内容多样性）：是否展示了多种精彩类型（舞蹈、互动、搞笑、展示）？
5. **retention**（完播率预测）：观众会看完整个视频吗？哪里可能流失？
6. **overall**（综合评分）：如果满分 10 分，这个视频能打几分？

严格按以下 JSON 格式输出：
```json
{
  "scores": {
    "hook_power": 8,
    "pacing": 7,
    "climax": 8,
    "diversity": 6,
    "retention": 7,
    "overall": 7
  },
  "strengths": ["具体优点1", "具体优点2"],
  "weaknesses": ["具体问题1", "具体问题2"],
  "actions": [
    {
      "action": "remove|replace|reorder|add_more",
      "target": "描述哪个片段或问题",
      "start_sec": 5,
      "reason": "为什么要调整",
      "type": "dance"
    }
  ],
  "verdict": "pass|needs_work|redo",
  "one_line": "一句话总结这个视频的整体感觉"
}
```

评分标准：
- 9-10: 有爆款潜力，可以直接发布
- 7-8: 不错，微调后可发布
- 5-6: 平庸，需要较大调整
- 1-4: 不合格，需要重做

请诚实评价，不要客气。指出具体问题比笼统表扬更有价值。"""


def evaluate_video(video_path, round_num, clip_info):
    """发送成片给 Qwen-Omni 评测"""
    # 压缩成片用于评测（降分辨率节省传输）
    eval_video = f"/tmp/harness_eval_{round_num}.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-i", video_path,
        "-vf", "scale=360:-2",
        "-c:v", "libx264", "-preset", "fast", "-b:v", "300k",
        "-c:a", "aac", "-b:a", "48k", "-ac", "1",
        eval_video,
    ], capture_output=True, check=True)

    size_mb = os.path.getsize(eval_video) / 1024 / 1024
    print(f"  评测视频: {size_mb:.1f}MB")

    with open(eval_video, "rb") as f:
        video_b64 = base64.b64encode(f.read()).decode("utf-8")
    os.remove(eval_video)

    # 附带剪辑单信息，让评审知道每个片段是什么
    clip_summary = "\n".join([
        f"  片段{i+1}: {c['start_sec']}s +{c['use_duration']}s [{c['type']}] {c['hook']}"
        for i, c in enumerate(clip_info)
    ])

    user_msg = f"""这是一个直播精彩片段混剪视频（第 {round_num} 版）。

剪辑单：
{clip_summary}

请评测这个视频的质量，严格按 JSON 格式输出。"""

    completion = client.chat.completions.create(
        model="qwen3-omni-flash",
        messages=[
            {"role": "system", "content": EVAL_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "video_url", "video_url": {"url": f"data:video/mp4;base64,{video_b64}"}},
                    {"type": "text", "text": user_msg},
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


def parse_eval(raw_text):
    """从评测输出中提取 JSON"""
    import re
    m = re.search(r'```(?:json)?\s*\n?(.*?)\n?```', raw_text, re.DOTALL)
    text = m.group(1) if m else raw_text
    m = re.search(r'\{.*\}', text, re.DOTALL)
    if m:
        try:
            return json.loads(m.group(0))
        except json.JSONDecodeError:
            pass
    return None


# ═══════════════════════════════════════════════════════════════
# 4. 主循环
# ═══════════════════════════════════════════════════════════════

def main():
    print("═" * 60)
    print("  视频剪辑 Harness — Analyze → Edit → Evaluate → Iterate")
    print("═" * 60)

    # 加载分析结果
    with open(HIGHLIGHTS_FILE) as f:
        data = json.load(f)
    highlights = data["highlights"]
    print(f"\n加载 {len(highlights)} 个高光片段")
    print(f"目标: {TARGET_DURATION}s 成片, 评分 ≥ {TARGET_SCORE}\n")

    feedback = None
    best_score = 0
    best_output = None

    for round_num in range(1, MAX_ROUNDS + 1):
        print(f"\n{'━' * 60}")
        print(f"  Round {round_num}/{MAX_ROUNDS}")
        print(f"{'━' * 60}")

        # ── 选片 ──
        print("\n📋 选片:")
        clips = select_clips(highlights, feedback)
        if not clips:
            print("  没有可选片段，退出")
            break

        total_dur = sum(c["use_duration"] for c in clips)
        types = set(c["type"] for c in clips)
        avg_score = sum(c["score"] for c in clips) / len(clips)
        print(f"  选中 {len(clips)} 片段, {total_dur}s, 均分 {avg_score:.1f}")
        print(f"  类型覆盖: {', '.join(sorted(types))}")

        # ── 剪辑 ──
        output_path = f"highlight_v{round_num}.mp4"
        print(f"\n✂️  剪辑:")
        actual_dur = cut_video(clips, output_path, round_num)

        # ── 评测 ──
        print(f"\n🔍 评测中...")
        eval_raw = evaluate_video(output_path, round_num, clips)
        eval_data = parse_eval(eval_raw)

        if not eval_data:
            print(f"  ⚠ 评测 JSON 解析失败")
            print(f"  原始输出: {eval_raw[:300]}")
            # 保存原始输出以便调试
            with open(f"eval_raw_v{round_num}.txt", "w") as f:
                f.write(eval_raw)
            continue

        scores = eval_data.get("scores", {})
        overall = scores.get("overall", 0)

        print(f"\n  📊 评分:")
        for k, v in scores.items():
            bar = "█" * v + "░" * (10 - v)
            label = {"hook_power": "钩子力", "pacing": "节奏感", "climax": "高潮",
                     "diversity": "多样性", "retention": "完播率", "overall": "综合"}
            print(f"    {label.get(k, k):6s} {bar} {v}/10")

        print(f"\n  ✅ 优点: {', '.join(eval_data.get('strengths', []))}")
        print(f"  ❌ 问题: {', '.join(eval_data.get('weaknesses', []))}")
        print(f"  💬 {eval_data.get('one_line', '')}")
        verdict = eval_data.get("verdict", "needs_work")
        print(f"  📋 判定: {verdict}")

        # 保存评测
        with open(f"eval_v{round_num}.json", "w") as f:
            json.dump(eval_data, f, ensure_ascii=False, indent=2)

        # 记录最佳版本
        if overall > best_score:
            best_score = overall
            best_output = output_path

        # 判断是否通过
        if overall >= TARGET_SCORE or verdict == "pass":
            print(f"\n🎉 评分 {overall}/10 达标！")
            break

        if round_num < MAX_ROUNDS:
            print(f"\n  评分 {overall}/10 < 目标 {TARGET_SCORE}，根据反馈调整...")
            feedback = eval_data
        else:
            print(f"\n  已达最大迭代次数")

    # ── 最终输出 ──
    print(f"\n{'═' * 60}")
    if best_output:
        # 复制最佳版本为最终输出
        final = "highlight_final.mp4"
        if best_output != final:
            subprocess.run(["cp", best_output, final])
        probe = subprocess.run(
            ["ffprobe", "-v", "quiet", "-show_entries", "format=duration,size", "-of", "csv=p=0", final],
            capture_output=True, text=True,
        )
        dur, size = probe.stdout.strip().split(",")
        print(f"  最终输出: {final}")
        print(f"  时长: {float(dur):.1f}s")
        print(f"  大小: {int(size)/1024/1024:.1f}MB")
        print(f"  最佳评分: {best_score}/10")
    else:
        print("  未能生成满意的视频")
    print(f"{'═' * 60}")


if __name__ == "__main__":
    main()
