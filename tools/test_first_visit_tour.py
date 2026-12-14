"""A browser with no saved state must get the welcome tour once, on desktop and mobile."""

from playwright.sync_api import sync_playwright
from chromium_runtime import chromium_executable


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=chromium_executable(), headless=True)
        for viewport, mobile in (({"width": 390, "height": 844}, True), ({"width": 1280, "height": 800}, False)):
            context = browser.new_context(viewport=viewport, is_mobile=mobile, has_touch=mobile)
            page = context.new_page()
            page.route("https://**", lambda route: route.abort())
            page.goto("http://127.0.0.1:8000/")
            popover = page.locator(".driver-popover")
            popover.wait_for(timeout=12000)
            box = popover.bounding_box()
            assert box["x"] >= 0 and box["x"] + box["width"] <= viewport["width"], (viewport, box)
            assert page.evaluate("localStorage.getItem('coacus-welcome-tour')") == "true"
            page.keyboard.press("Escape")
            page.reload()
            page.locator("#stage[data-style]").wait_for()
            page.wait_for_timeout(1500)
            assert page.locator(".driver-popover").count() == 0, "welcome tour must not repeat"
            context.close()
        browser.close()


if __name__ == "__main__":
    main()
