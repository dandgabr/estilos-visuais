"""Keep dashboard effect layers aligned with the stage as the page scrolls."""

from playwright.sync_api import sync_playwright

from chromium_runtime import chromium_executable
from test_studio import gallery_server


LAYERS = {
    "organic-biophilic": ".fx-bio-canvas",
    "kawaii-pastel-soft": ".fx-kawaii-canvas",
    "fluid-liquid-morph": ".fx-liquid-canvas",
    "isometric": ".fx-iso-canvas",
    "parallax-scrolling": ".fx-px",
}


def test_sticky_effects():
    with gallery_server() as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=chromium_executable())
        page = browser.new_page(viewport={"width": 375, "height": 740})
        page.context.route("https://**", lambda route: route.abort())
        page.add_init_script("localStorage.setItem('coacus-welcome-tour', 'true')")
        page.set_default_timeout(8000)
        stage = page.locator("#stage")

        for slug, selector in LAYERS.items():
            page.goto(f"{base}/#{slug}")
            layer = page.locator(selector)
            layer.wait_for()
            assert layer.evaluate("layer => layer.getBoundingClientRect().height > 0"), slug

            # Scroll past the first screen, while still within the dashboard.
            stage.evaluate("stage => stage.scrollTo({top: 740, behavior: 'instant'})")
            page.wait_for_function(
                """selector => {
                    const stage = document.querySelector('#stage');
                    const layer = stage.querySelector(selector);
                    return stage.scrollTop > stage.clientHeight && layer
                        && Math.abs(layer.getBoundingClientRect().top - stage.getBoundingClientRect().top) < 2;
                }""",
                arg=selector,
            )

            page.locator("#effects-toggle").click()
            layer.wait_for(state="detached")
            page.locator("#effects-toggle").click()
            layer.wait_for()
            assert page.locator(selector).count() == 1, slug

            page.evaluate("slug => { location.hash = `${slug}/exemplos/login`; }", slug)
            page.locator('#view-exemplos [data-example="login"]:not([hidden])').wait_for()
            layer.wait_for(state="detached")

        assert page.evaluate(
            """async () => {
                const { mountStickyLayer } = await import('/styles/fx/sticky-layer.js');
                const empty = document.createElement('div');
                empty.hidden = true;
                document.body.append(empty);
                const layer = document.createElement('canvas');
                const remove = mountStickyLayer(empty, layer);
                const ok = empty.contains(layer) && layer.parentNode.style.blockSize === '0px';
                remove();
                empty.remove();
                return ok && !layer.isConnected;
            }"""
        )
        browser.close()


if __name__ == "__main__":
    test_sticky_effects()
    print(f"{len(LAYERS)} local effect layers tracked the stage and cleaned up")
