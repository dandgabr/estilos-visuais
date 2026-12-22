"""Capture composed frames and verify that pause and reduced motion settle the stage."""
import argparse
import io
import json
from pathlib import Path
from hashlib import sha256

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

from audit_studio import APPEARANCES, inventory
from test_studio import ROOT, chromium_executable, gallery_server


STATE = """() => {
  const stage = document.querySelector('#stage');
  return {
    running: stage.getAnimations({subtree: true}).filter(animation => animation.playState === 'running').length,
    canvases: stage.querySelectorAll('canvas').length,
    effect: stage.dataset.motionActive,
    heading: (stage.querySelector('.display')?.textContent || '').trim(),
  };
}"""


def changed_pixels(first, second):
    a = Image.open(io.BytesIO(first)).convert("RGB")
    b = Image.open(io.BytesIO(second)).convert("RGB")
    difference = ImageChops.difference(a, b).convert("L")
    return difference.width * difference.height - difference.histogram()[0]


def example_motion(page, slug):
    page.evaluate("slug => location.hash = slug + '/exemplos/estados'", slug)
    loading = page.locator("#example-show-loading")
    loading.click()
    page.emulate_media(reduced_motion="no-preference")
    stage = page.locator("#stage")
    stage.evaluate("e => e.scrollTop = 0")
    page.wait_for_function("document.querySelector('#stage').dataset.motionActive === 'true'")
    loader = page.locator(".example-loader")
    page.wait_for_function("document.querySelector('.example-loader')?.dataset.ticking === 'true'", timeout=3000)
    animation = loader.get_attribute("data-ticking")
    first = loader.get_attribute("aria-valuenow")
    page.wait_for_function(
        "value => document.querySelector('.example-loader').getAttribute('aria-valuenow') !== value",
        arg=first, timeout=3000,
    )
    page.locator("#effects-toggle").click()
    page.wait_for_function("document.querySelector('.example-loader').dataset.ticking === 'false'")
    paused_value = loader.get_attribute("aria-valuenow")
    page.wait_for_timeout(450)
    paused = "static" if loader.get_attribute("aria-valuenow") == paused_value else "moving"
    page.locator("#effects-toggle").click()
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_function("document.querySelector('#stage').dataset.motionActive === 'false'")
    page.wait_for_function("document.querySelector('.example-loader').dataset.ticking === 'false'")
    running = loader.evaluate(
        "e => [e, ...e.querySelectorAll('*')].some((n) => [getComputedStyle(n), getComputedStyle(n, '::before'),"
        " getComputedStyle(n, '::after')].some((s) => s.animationName !== 'none'))"
    )
    reduced = "moving" if running else "static"
    page.evaluate("slug => location.hash = slug", slug)
    page.locator("#view-painel:not([hidden])").wait_for()
    return {"animation": animation, "paused": paused, "reduced": reduced}


def run(browser, base, selected, target):
    context = browser.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900})
    context.route("https://**", lambda route: route.abort())
    context.add_init_script("localStorage.setItem('coacus-welcome-tour', 'true')")
    page = context.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.text.startswith("FX: ") else None)
    page.goto(f"{base}/#{selected[0]}")
    stage = page.locator("#stage")
    rows = []
    for slug in selected:
        page.evaluate("slug => { location.hash = slug; }", slug)
        page.wait_for_function("slug => document.querySelector('#stage').dataset.style === slug", arg=slug)
        for appearance in APPEARANCES:
            page.locator(f'#appearance-options [value="{appearance}"]').click()
            page.wait_for_function("a => (document.querySelector('#stage').dataset.variant || 'default') === a", arg=appearance)
            page.emulate_media(reduced_motion="no-preference")
            page.evaluate("document.fonts.ready")
            page.mouse.move(0, 0)
            stage.evaluate("e => e.scrollTo({top:0,behavior:'instant'})")
            first = stage.screenshot()
            box = stage.bounding_box()
            page.mouse.move(box["x"] + box["width"] * .65, box["y"] + box["height"] * .4)
            stage.evaluate("e => e.scrollTo({top:Math.min(380, e.scrollHeight - e.clientHeight),behavior:'instant'})")
            page.wait_for_timeout(160)
            moving = page.evaluate(STATE)
            active = stage.screenshot()
            page.wait_for_timeout(120)
            sameScrollFrame = stage.screenshot()
            page.mouse.move(0, 0)
            page.emulate_media(reduced_motion="reduce")
            page.wait_for_function("document.querySelector('#stage').dataset.motionActive === 'false'")
            page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            page.wait_for_timeout(120)
            reduced = page.evaluate(STATE)
            # Prime the compositor after removing effect layers. Art Deco's first
            # raster can differ while the subsequent reduced frames are stable.
            stage.screenshot()
            page.wait_for_timeout(130)
            stable = stage.screenshot()
            page.wait_for_timeout(130)
            settled = stage.screenshot()
            examples = example_motion(page, slug)
            row = {
                "slug": slug, "appearance": appearance, "active": moving, "reduced": reduced,
                "examplesMotion": examples,
                "pointerAndScrollChangePixels": changed_pixels(first, active),
                "sameScrollChangePixels": changed_pixels(active, sameScrollFrame),
                "settledChangePixels": changed_pixels(stable, settled),
                "activeFrameSha256": sha256(active).hexdigest(),
                "fallbackFrameSha256": sha256(settled).hexdigest(),
                "runtimeErrors": errors[:],
            }
            errors.clear()
            if target:
                target.mkdir(parents=True, exist_ok=True)
                (target / f"{slug}-{appearance}-active.png").write_bytes(active)
                (target / f"{slug}-{appearance}-fallback.png").write_bytes(settled)
            rows.append(row)
    context.close()
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--slugs", nargs="+")
    parser.add_argument("--shard", nargs=2, type=int, default=(0, 1))
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    all_slugs = inventory(args.root)
    index, count = args.shard
    if not 0 <= index < count or (args.slugs and not set(args.slugs) <= set(all_slugs)):
        parser.error("invalid shard or unknown slug")
    selected = [slug for slug in all_slugs if not args.slugs or slug in args.slugs][index::count]
    if not selected:
        parser.error("empty shard")
    with gallery_server(args.root) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=chromium_executable())
        rows = run(browser, base, selected, args.screenshots)
        version = browser.version
        browser.close()
    failures = sum(
        bool(row["runtimeErrors"] or row["reduced"]["running"] or row["reduced"]["canvases"]
             or row["settledChangePixels"] or not row["reduced"]["heading"]
             or row["examplesMotion"] != {"animation": "true", "paused": "static", "reduced": "static"})
        for row in rows
    )
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps({"browser": version, "cases": rows, "failures": failures}, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(rows)} effect pairs, {failures} failures: {args.report}")
    raise SystemExit(bool(failures))


if __name__ == "__main__":
    main()
