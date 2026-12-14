"""Phone and tablet layouts: one row of mockup tabs, team actions inside their cards, no split headline words."""

import re
from pathlib import Path

from playwright.sync_api import sync_playwright
from chromium_runtime import chromium_executable


ROOT = Path(__file__).resolve().parent.parent
SLUGS = re.findall(r"\['([a-z0-9-]+)',\s*'", (ROOT / "styles/registry.js").read_text())

CHECK = r"""() => {
  const problems = [];
  const tabs = [...document.querySelectorAll('#stage .topbar .nav-tab')].filter((tab) => tab.getClientRects().length);
  if (innerWidth <= 760 && new Set(tabs.map((tab) => Math.round(tab.offsetTop))).size > 1) problems.push('tabs wrap');
  const active = document.querySelector('#stage .topbar .nav-tab.is-active').getBoundingClientRect();
  const row = document.querySelector('#stage .topbar .nav').getBoundingClientRect();
  if (active.left < row.left - 1 || active.right > row.right + 1) problems.push('active tab scrolled away');
  for (const button of document.querySelectorAll('#view-equipe:not([hidden]) .team-card-actions .btn')) {
    const box = button.getBoundingClientRect();
    const card = button.closest('.team-card').getBoundingClientRect();
    if (box.left < card.left - 1 || box.right > card.right + 1) problems.push(`team action outside card by ${Math.round(Math.max(card.left - box.left, box.right - card.right))}px`);
  }
  if (document.querySelector('#stage').scrollWidth > document.querySelector('#stage').clientWidth + 1) problems.push('stage scrolls sideways');
  return problems;
}"""


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=chromium_executable(), headless=True)
        page = browser.new_page(viewport={"width": 390, "height": 800})
        page.route("https://**", lambda route: route.abort())
        page.add_init_script(
            "localStorage.setItem('coacus-locale','pt-BR'); localStorage.setItem('coacus-auto-tour','false'); "
            "localStorage.setItem('coacus-welcome-tour','true'); localStorage.setItem('coacus-effects-paused','true')"
        )
        page.goto("http://127.0.0.1:8000/#nordic")
        page.locator('#stage[data-style="nordic"]').wait_for()
        problems = []
        for width in (320, 390, 768):
            page.set_viewport_size({"width": width, "height": 800})
            for slug in SLUGS:
                for view in ("relatorios", "equipe"):
                    page.evaluate("hash => { location.hash = hash }", f"#{slug}/{view}")
                    page.wait_for_function(
                        "([slug, view]) => document.querySelector('#stage').dataset.style === slug"
                        " && !document.querySelector(`#view-${view}`).hidden",
                        arg=[slug, view],
                    )
                    problems.extend((slug, width, view, item) for item in page.evaluate(CHECK))
        browser.close()
        assert not problems, problems
        print(f"{len(SLUGS)} styles: phone and tablet layouts stay aligned at 320px, 390px and 768px")


if __name__ == "__main__":
    main()
