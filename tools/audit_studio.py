"""Validate the Coacus studio in real viewports and capture review evidence."""
from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path
from hashlib import sha256

from playwright.sync_api import sync_playwright
from chromium_runtime import chromium_executable
from test_studio import gallery_server, ROOT


VIEWPORTS = ((320, 720), (375, 800), (768, 900), (1280, 900), (1280, 460))
VIEWS = ("painel", "projetos", "equipe", "relatorios")
EXAMPLES = ("dialogos", "login", "documento", "estados")
SCENES = (*VIEWS, *(f"exemplos/{example}" for example in EXAMPLES))
APPEARANCES = ("default", "alternate")


def inventory(root=ROOT):
    script = "import {STYLES} from './styles/registry.js'; console.log(JSON.stringify(STYLES.map(s=>s.slug)));"
    return json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=root))


def validate_cases(records, expected):
    identities = [(r["slug"], r["appearance"], r["view"], tuple(r["viewport"])) for r in records]
    if len(identities) != len(set(identities)) or set(identities) != expected:
        raise ValueError("Duplicate, missing or unexpected cases in the browser matrix")


PROBE = """() => {
  const stage = document.querySelector('#stage');
  const active = stage.querySelector('.view-pane:not([hidden])');
  const tabs = [...stage.querySelectorAll('[role=tab]')];
  const extent = stage.getBoundingClientRect();
  const contents = active.getBoundingClientRect();
  const selected = stage.querySelector('[aria-selected=true]');
  const primary = selected.getBoundingClientRect();
  const example = active.querySelector('[data-example]:not([hidden])');
  const heading = (example ?? active).querySelector('h1, h2');
  const text = document.createRange();
  if (heading) text.selectNodeContents(heading);
  const headingOwner = (heading?.closest('.hero, .view-header') ?? active).getBoundingClientRect();
  const clippedHeading = [...text.getClientRects()].some(rect => rect.width > 0
    && (rect.left < extent.left - 2 || rect.right > extent.right + 2
      || rect.left < headingOwner.left - 4 || rect.right > headingOwner.right + 4));
  const tablist = selected.parentElement.getBoundingClientRect();
  const visibleLeft = Math.max(extent.left, tablist.left, primary.left);
  const visibleRight = Math.min(extent.right, tablist.right, primary.right);
  const x = (visibleLeft + visibleRight) / 2;
  const y = (primary.top + primary.bottom) / 2;
  const target = document.elementFromPoint(x, y);
  return {
    route: location.hash.slice(1), view: example ? `exemplos/${example.dataset.example}` : active.id.replace('view-', ''),
    appearance: stage.dataset.variant || 'default',
    slug: stage.dataset.style,
    overflows: document.documentElement.scrollWidth > innerWidth
      || contents.left < extent.left - 1 || contents.right > extent.right + 1,
    tabs: tabs.filter(tab => tab.tabIndex === 0).length,
    hidden: [...stage.querySelectorAll('.view-pane[hidden]')].every(pane => getComputedStyle(pane).display === 'none'),
    visibleTab: primary.width > 0 && primary.height > 0,
    hittableTab: visibleRight > visibleLeft && selected.contains(target),
    clippedHeading,
    exampleOverflow: !!example && example.scrollWidth > example.clientWidth + 2,
    pickerVisible: !example || document.querySelector('#example-picker').getBoundingClientRect().height >= 44,
    background: getComputedStyle(stage).getPropertyValue('--bg').trim(),
  };
}"""


def matrix(browser, origin, slugs, locale, output):
    rows = []
    for width, height in VIEWPORTS:
        context = browser.new_context(locale=locale, viewport={"width": width, "height": height}, reduced_motion="reduce")
        context.route("https://**", lambda route: route.abort())
        context.add_init_script("localStorage.setItem('coacus-welcome-tour', 'true')")
        errors = []
        page = None
        for index, slug in enumerate(slugs):
            # Bound synthetic history writes per document. WebKit rate-limits
            # replaceState when many routes are exercised within a few seconds.
            if index % 4 == 0:
                if page is not None:
                    page.close()
                page = context.new_page()
                page.set_default_timeout(12000)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"{origin}/#{slug}")
            else:
                page.evaluate("slug => { location.hash = slug; }", slug)
            page.locator(f'#stage[data-style="{slug}"]').wait_for()
            for appearance in APPEARANCES:
                page.locator(f'#appearance-options [value="{appearance}"]').evaluate("control => control.click()")
                page.wait_for_function("a => (document.querySelector('#stage').dataset.variant || 'default') === a", arg=appearance)
                page.evaluate("document.fonts.ready")
                screenshot_hash = None
                if output and width in (320, 1280):
                    page.locator("#tab-painel").evaluate("tab => tab.click()")
                    page.locator("#stage").evaluate("e => e.scrollTo({top:0, left:0, behavior:'instant'})")
                    shot = output / f"{slug}-{appearance}-{width}x{height}.png"
                    page.screenshot(path=shot, animations="disabled")
                    screenshot_hash = sha256(shot.read_bytes()).hexdigest()
                results = page.evaluate("""scenes => scenes.map(scene => {
                  const [tab, example] = scene.split('/');
                  document.getElementById('tab-' + tab).click();
                  if (example) {
                    const picker = document.getElementById('example-picker');
                    picker.value = example;
                    picker.dispatchEvent(new Event('change', { bubbles:true }));
                  }
                  document.getElementById('stage').scrollTo({top:0, left:0, behavior:'instant'});
                  return (""" + PROBE + """)();
                })""", SCENES)
                for view, result in zip(SCENES, results, strict=True):
                    problems = []
                    if (result["slug"], result["appearance"], result["view"]) != (slug, appearance, view):
                        problems.append("committed state")
                    if result["route"] != (slug if view == "painel" else f"{slug}/{view}"):
                        problems.append("route")
                    if result["overflows"] or result["tabs"] != 1 or not result["hidden"] or not result["visibleTab"] or not result["hittableTab"] or result["clippedHeading"]:
                        problems.append("geometry or semantics")
                    if result["exampleOverflow"] or not result["pickerVisible"]:
                        problems.append("example geometry")
                    if not result["background"] or errors:
                        problems.append("stylesheet or runtime")
                    row = {"slug": slug, "appearance": appearance, "view": view, "viewport": [width, height], "problems": problems, "probe": result, "pageErrors": errors[:]}
                    rows.append(row)
                    errors.clear()
                    if screenshot_hash and view == "painel":
                        row["screenshotSha256"] = screenshot_hash
            page.locator('#appearance-options [value="default"]').evaluate("control => control.click()")
            page.wait_for_function("!document.querySelector('#stage').dataset.variant")
        context.close()
    validate_cases(rows, {(slug, appearance, view, viewport) for slug in slugs for appearance in APPEARANCES for view in SCENES for viewport in VIEWPORTS})
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT, help="product snapshot to serve")
    parser.add_argument("--slugs", nargs="+")
    parser.add_argument("--locale", default="pt-BR")
    parser.add_argument("--engine", choices=("chromium", "firefox", "webkit"), default="chromium")
    parser.add_argument("--shard", nargs=2, type=int, metavar=("INDEX", "COUNT"), default=(0, 1))
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    slugs = inventory(args.root)
    index, count = args.shard
    if not 0 <= index < count:
        parser.error("shard INDEX must be between 0 and COUNT - 1")
    if args.slugs and not set(args.slugs) <= set(slugs):
        parser.error("unknown slug")
    selected = [slug for slug in slugs if not args.slugs or slug in args.slugs][index::count]
    if not selected:
        parser.error("no styles in shard")
    with gallery_server(args.root) as origin, sync_playwright() as playwright:
        launch = {"executable_path": chromium_executable()} if args.engine == "chromium" else {}
        browser = getattr(playwright, args.engine).launch(**launch)
        rows = matrix(browser, origin, selected, args.locale, args.screenshots)
        version = browser.version
        browser.close()
    failures = sum(bool(row["problems"]) for row in rows)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps({"engine": args.engine, "browser": version, "locale": args.locale, "cases": rows, "failures": failures}, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(rows)} cases, {failures} failures: {args.report}")
    raise SystemExit(bool(failures))


if __name__ == "__main__":
    main()
