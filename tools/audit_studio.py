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


VIEWPORTS = ((320, 720), (375, 800), (768, 900), (1280, 900))
VIEWS = ("painel", "projetos", "equipe", "relatorios")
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
  const heading = active.querySelector('h1, h2');
  const text = document.createRange();
  if (heading) text.selectNodeContents(heading);
  const headingOwner = (heading?.closest('.hero, .view-header') ?? active).getBoundingClientRect();
  const clippedHeading = [...text.getClientRects()].some(rect => rect.width > 0
    && (rect.left < extent.left - 2 || rect.right > extent.right + 2
      || rect.left < headingOwner.left - 4 || rect.right > headingOwner.right + 4));
  const x = Math.max(extent.left, primary.left) + Math.min(extent.right - Math.max(extent.left, primary.left), primary.width) / 2;
  const y = (primary.top + primary.bottom) / 2;
  const target = document.elementFromPoint(x, y);
  return {
    route: location.hash.slice(1), view: active.id.replace('view-', ''),
    appearance: stage.dataset.variant || 'default',
    slug: stage.dataset.style,
    overflows: document.documentElement.scrollWidth > innerWidth
      || contents.left < extent.left - 1 || contents.right > extent.right + 1,
    tabs: tabs.filter(tab => tab.tabIndex === 0).length,
    hidden: [...stage.querySelectorAll('.view-pane[hidden]')].every(pane => getComputedStyle(pane).display === 'none'),
    visibleTab: primary.width > 0 && primary.height > 0,
    hittableTab: selected.contains(target),
    clippedHeading,
    background: getComputedStyle(stage).getPropertyValue('--bg').trim(),
  };
}"""


def matrix(browser, origin, slugs, locale, output):
    rows = []
    for width, height in VIEWPORTS:
        context = browser.new_context(locale=locale, viewport={"width": width, "height": height}, reduced_motion="reduce")
        context.route("https://**", lambda route: route.abort())
        page = context.new_page()
        page.set_default_timeout(12000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"{origin}/#{slugs[0]}")
        for slug in slugs:
            page.evaluate("slug => { location.hash = slug; }", slug)
            page.locator(f'#stage[data-style="{slug}"]').wait_for()
            for appearance in APPEARANCES:
                page.locator(f'#appearance-options [value="{appearance}"]').check()
                page.wait_for_function("a => (document.querySelector('#stage').dataset.variant || 'default') === a", arg=appearance)
                for view in VIEWS:
                    page.locator(f'#tab-{view}').evaluate("tab => tab.click()")
                    page.locator(f'#view-{view}:not([hidden])').wait_for()
                    page.locator("#stage").evaluate("e => e.scrollTo({top:0, left:0, behavior:'instant'})")
                    page.evaluate("document.fonts.ready")
                    result = page.evaluate(PROBE)
                    problems = []
                    if (result["slug"], result["appearance"], result["view"]) != (slug, appearance, view):
                        problems.append("committed state")
                    if result["route"] != (slug if view == "painel" else f"{slug}/{view}"):
                        problems.append("route")
                    if result["overflows"] or result["tabs"] != 1 or not result["hidden"] or not result["visibleTab"] or not result["hittableTab"] or result["clippedHeading"]:
                        problems.append("geometry or semantics")
                    if not result["background"] or errors:
                        problems.append("stylesheet or runtime")
                    row = {"slug": slug, "appearance": appearance, "view": view, "viewport": [width, height], "problems": problems, "probe": result, "pageErrors": errors[:]}
                    rows.append(row)
                    errors.clear()
                    if output and width in (320, 1280) and view == "painel":
                        shot = output / f"{slug}-{appearance}-{width}.png"
                        page.screenshot(path=shot, animations="disabled")
                        row["screenshotSha256"] = sha256(shot.read_bytes()).hexdigest()
            page.locator('#appearance-options [value="default"]').check()
            page.wait_for_function("!document.querySelector('#stage').dataset.variant")
        context.close()
    validate_cases(rows, {(slug, appearance, view, viewport) for slug in slugs for appearance in APPEARANCES for view in VIEWS for viewport in VIEWPORTS})
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT, help="product snapshot to serve")
    parser.add_argument("--slugs", nargs="+")
    parser.add_argument("--locale", default="pt-BR")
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
        browser = playwright.chromium.launch(executable_path=chromium_executable())
        rows = matrix(browser, origin, selected, args.locale, args.screenshots)
        version = browser.version
        browser.close()
    failures = sum(bool(row["problems"]) for row in rows)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps({"browser": version, "locale": args.locale, "cases": rows, "failures": failures}, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(rows)} cases, {failures} failures: {args.report}")
    raise SystemExit(bool(failures))


if __name__ == "__main__":
    main()
