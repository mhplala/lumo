"""
用 Playwright 抓取 TikTok Arena 直播间的视频流地址并下载。

使用方式：
1. 首次运行会打开浏览器，手动登录后脚本会保存登录状态
2. 后续运行会复用登录状态，自动抓取视频流
3. 抓到视频流后自动用 ffmpeg 下载

依赖：
  pip install playwright
  playwright install chromium
"""

import asyncio
import subprocess
import sys
from pathlib import Path
from playwright.async_api import async_playwright

TARGET_URL = sys.argv[1] if len(sys.argv) > 1 else (
    "https://arena.tiktok-row.net/search/liveRoomDetail?roomId="
    "_OGV002GP260406RoomID_EQxqxc9QqqUolewMLDtLnLioWQcNgmOO6Rm6LlqcKFN1KZAHjf9q4e744XzcsxTr88VThNvcv29cky0peOEUi8_"
)

AUTH_STATE_PATH = Path(__file__).parent / "auth_state.json"
VIDEO_EXTENSIONS = (".m3u8", ".flv", ".mp4", ".ts", ".mpd")
VIDEO_CONTENT_TYPES = ("video/", "application/x-mpegurl", "application/vnd.apple.mpegurl", "application/dash+xml")

# 收集到的视频流地址
found_urls: list[dict] = []


def on_request(request):
    url = request.url
    # 通过 URL 后缀判断
    if any(ext in url.split("?")[0].lower() for ext in VIDEO_EXTENSIONS):
        found_urls.append({"url": url, "source": "url_match"})
        print(f"[URL匹配] {url[:120]}...")


def on_response(response):
    url = response.url
    content_type = response.headers.get("content-type", "")
    # 通过 content-type 判断
    if any(ct in content_type.lower() for ct in VIDEO_CONTENT_TYPES):
        found_urls.append({"url": url, "source": "content_type", "type": content_type})
        print(f"[Content-Type匹配] {content_type} → {url[:120]}...")


async def main():
    async with async_playwright() as p:
        # 尝试复用登录状态
        storage_state = str(AUTH_STATE_PATH) if AUTH_STATE_PATH.exists() else None

        browser = await p.chromium.launch(headless=False)
        context = await browser.new_context(
            storage_state=storage_state,
            viewport={"width": 1280, "height": 800},
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
        )

        page = await context.new_page()

        # 监听所有网络请求和响应
        page.on("request", on_request)
        page.on("response", on_response)

        print(f"正在打开页面: {TARGET_URL[:80]}...")
        await page.goto(TARGET_URL, wait_until="domcontentloaded")

        # 检查是否需要登录（给用户时间操作）
        print()
        print("=" * 60)
        if not storage_state:
            print("首次运行，请在浏览器中完成登录。")
            print("登录成功后页面会跳转到直播间详情。")
        else:
            print("已加载保存的登录状态。")
        print("脚本正在监听网络请求，等待视频流地址...")
        print("如果页面有视频播放器，请点击播放。")
        print("按 Ctrl+C 或在终端输入回车结束抓取。")
        print("=" * 60)
        print()

        # 持续等待，直到用户手动停止或抓到视频
        try:
            # 每秒检查一次是否抓到视频，最多等待 5 分钟
            for i in range(300):
                await asyncio.sleep(1)
                if found_urls:
                    # 抓到后再多等几秒，可能有更多流
                    print("已发现视频流，再等待 5 秒收集更多...")
                    await asyncio.sleep(5)
                    break
        except KeyboardInterrupt:
            print("\n用户中断。")

        # 保存登录状态
        await context.storage_state(path=str(AUTH_STATE_PATH))
        print(f"登录状态已保存到 {AUTH_STATE_PATH}")

        await browser.close()

    # 输出结果
    if not found_urls:
        print("\n未抓取到视频流地址。可能原因：")
        print("  1. 需要登录后才能查看")
        print("  2. 直播已结束，没有回放")
        print("  3. 视频使用了加密流或 WebRTC（非 HTTP 流）")
        print("\n建议：重新运行脚本，在浏览器中登录后等待页面加载完成。")
        return

    # 去重
    unique_urls = list({item["url"]: item for item in found_urls}.values())
    print(f"\n共抓取到 {len(unique_urls)} 个视频流地址：")
    for i, item in enumerate(unique_urls, 1):
        print(f"  [{i}] {item['url'][:150]}")

    # 尝试用 ffmpeg 下载第一个
    best = unique_urls[0]["url"]
    output_file = "live_room_video.mp4"
    print(f"\n正在用 ffmpeg 下载: {best[:100]}...")
    print(f"输出文件: {output_file}")

    # 许多 CDN（Bilibili / 抖音 / TikTok 等）校验 Referer 防盗链，必须带着发请求页作为 Referer。
    from urllib.parse import urlparse
    page_origin = f"{urlparse(TARGET_URL).scheme}://{urlparse(TARGET_URL).netloc}/"
    headers = (
        f"Referer: {page_origin}\r\n"
        "User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36\r\n"
    )

    base_cmd = [
        "ffmpeg", "-y",
        "-headers", headers,
        "-i", best,
    ]
    try:
        subprocess.run(base_cmd + ["-c", "copy", output_file], check=True)
        print(f"\n下载完成: {output_file}")
    except FileNotFoundError:
        print("\nffmpeg 未安装。请手动下载：")
        print(f"  ffmpeg -headers '{headers}' -i \"{best}\" -c copy {output_file}")
    except subprocess.CalledProcessError:
        print("\nffmpeg 下载失败，尝试转码模式...")
        try:
            subprocess.run(
                base_cmd + ["-c:v", "libx264", "-c:a", "aac", output_file],
                check=True,
            )
            print(f"\n下载完成: {output_file}")
        except subprocess.CalledProcessError as e:
            print(f"\n下载失败: {e}")
            print(f"请手动尝试: ffmpeg -headers '{headers}' -i \"{best}\" -c copy {output_file}")


if __name__ == "__main__":
    asyncio.run(main())
