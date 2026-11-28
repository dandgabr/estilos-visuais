"""Browser regressions for the gallery's public workflows."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import unittest

from playwright.sync_api import sync_playwright
from chromium_runtime import chromium_executable


ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


@contextmanager
def gallery_server(directory=ROOT):
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=directory)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


class StudioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = gallery_server()
        cls.url = cls.server.__enter__()
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(executable_path=chromium_executable())

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()
        cls.server.__exit__(None, None, None)

    def setUp(self):
        self.context = self.browser.new_context(locale="en-US", viewport={"width": 375, "height": 740})
        self.context.route("https://**", lambda route: route.abort())
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()

    def visit(self, slug="nordic", view="projetos"):
        self.page.goto(f"{self.url}/#{slug}/{view}")
        self.page.locator(f'#stage[data-style="{slug}"]').wait_for()

    def test_mobile_catalog_and_tab_keyboard(self):
        self.visit()
        self.page.keyboard.press("Tab")
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "toggle")
        self.assertEqual(self.page.locator("#toggle").get_attribute("aria-expanded"), "false")
        self.page.locator("#toggle").click()
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "search")
        self.page.locator("#search").fill("clean and functional")
        self.assertGreater(self.page.locator("#list a").count(), 0)
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "toggle")
        self.page.locator("#tab-projetos").focus()
        self.page.keyboard.press("ArrowRight")
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "tab-equipe")
        self.assertTrue(self.page.url.endswith("#nordic/equipe"))
        self.assertEqual(self.page.locator(".driver-popover").count(), 0)

    def test_failed_theme_retains_committed_css_route_and_preference(self):
        self.visit()
        self.page.route("**/styles/flat-design.css?*", lambda route: route.abort())
        self.page.evaluate("location.hash = 'flat-design/equipe'")
        self.page.locator("#studio-retry").wait_for()
        self.assertTrue(self.page.url.endswith("#nordic/projetos"))
        self.assertEqual(self.page.locator("#stage").get_attribute("data-style"), "nordic")
        self.assertEqual(self.page.evaluate("localStorage.getItem('estilo')"), "nordic")

    def test_refining_pending_navigation_keeps_history_entry(self):
        self.visit(view="painel")
        pending = []
        pattern = "**/styles/flat-design.css?*"
        self.page.route(pattern, lambda route: pending.append(route))
        self.page.locator("#next").click()
        self.page.wait_for_timeout(150)
        self.assertTrue(pending)
        self.page.locator("#tab-projetos").click()
        while pending:
            pending.pop().continue_()
        self.page.unroute(pattern)
        self.page.locator('#stage[data-style="flat-design"] #view-projetos:not([hidden])').wait_for()
        self.page.go_back()
        self.page.locator('#stage[data-style="nordic"] #view-painel:not([hidden])').wait_for()

    def test_kinetic_remount_uses_the_committed_language(self):
        self.visit("kinetic-typography", "painel")
        heading = self.page.locator(".display.kt-in")
        heading.wait_for()
        english = heading.get_attribute("aria-label")
        self.page.locator("#locale-trigger").click()
        self.page.locator('#locale-options [value="de-DE"]').click()
        self.page.locator('html[lang="de-DE"] .display.kt-in').wait_for()
        german = heading.get_attribute("aria-label")
        self.assertNotEqual(german, english)
        self.page.locator("#effects-toggle").click()
        self.assertEqual(self.page.locator(".hero .display").text_content(), german)

    def test_micro_interaction_keeps_translatable_control_label(self):
        self.visit("micro-interactions", "painel")
        control = self.page.locator("#view-painel form button[type=submit]")
        initial = control.text_content()
        control.click()
        self.page.locator("button[data-state=loading]").wait_for()
        self.page.locator("#locale-trigger").click()
        self.page.locator('#locale-options [value="de-DE"]').click()
        self.page.locator('html[lang="de-DE"]').wait_for()
        self.assertNotEqual(control.text_content(), initial)
        self.assertNotIn("data-state", control.evaluate("e => e.outerHTML"))

    def test_latest_route_wins_and_legacy_back_is_usable(self):
        self.visit()
        pending = []
        self.page.route("**/styles/cyberpunk.css?*", lambda route: pending.append(route))
        self.page.evaluate("location.hash = 'cyberpunk/projetos'")
        self.page.wait_for_timeout(200)
        self.assertTrue(pending)
        self.page.evaluate("location.hash = 'cyberpunk/equipe'")
        while pending:
            pending.pop().continue_()
        self.page.unroute("**/styles/cyberpunk.css?*")
        self.page.locator('#stage[data-style="cyberpunk"] #view-equipe:not([hidden])').wait_for()
        self.assertTrue(self.page.url.endswith("#cyberpunk/equipe"))
        self.page.go_back()
        self.page.locator('#view-projetos:not([hidden])').wait_for()
        self.assertTrue(self.page.url.endswith("#cyberpunk/projetos"))

    def test_late_locale_cannot_overwrite_last_choice(self):
        self.visit()
        pending = []
        self.page.route("**/i18n/locales/de-DE.js?*", lambda route: pending.append(route))
        self.page.locator("#locale-trigger").click()
        self.page.locator('#locale-options [value="de-DE"]').click()
        self.page.wait_for_timeout(200)
        self.assertTrue(pending)
        self.page.locator("#locale-trigger").click()
        self.page.locator('#locale-options [value="ar-SA"]').click()
        self.page.locator('html[lang="ar-SA"][dir="rtl"]').wait_for()
        pending[0].continue_()
        self.page.wait_for_timeout(200)
        self.assertEqual(self.page.locator('html').get_attribute("lang"), "ar-SA")
        self.assertEqual(self.page.evaluate("localStorage.getItem('coacus-locale')"), "ar-SA")

    def test_storage_denial_does_not_enable_tours(self):
        self.context.add_init_script("Storage.prototype.getItem = () => { throw new Error('denied'); }")
        self.visit()
        self.assertEqual(self.page.locator(".driver-popover").count(), 0)
        self.page.locator("#tour-btn").click()
        self.assertFalse(self.page.locator("#auto-tour-toggle").is_checked())

    def test_locale_failure_remains_recoverable(self):
        pattern = "**/i18n/locales/en-US.js?*"
        self.page.route(pattern, lambda route: route.abort())
        self.visit()
        self.assertGreater(self.page.locator("#category option").count(), 1)
        self.assertNotIn("studio.count", self.page.locator("#count").inner_text())
        self.assertEqual(self.page.locator("#locale-trigger-value").text_content(), "Português")
        self.page.locator("#studio-retry").wait_for()
        self.page.unroute(pattern)
        self.page.locator("#studio-retry").click()
        self.page.locator("html[lang=en-US]").wait_for()
        self.page.locator("#studio-retry").wait_for(state="hidden")

    def test_locale_retry_persists_manual_preference(self):
        self.visit()
        pattern = "**/i18n/locales/fr-FR.js?*"
        self.page.route(pattern, lambda route: route.abort())
        self.page.locator("#locale-trigger").click()
        self.page.locator('#locale-options [value="fr-FR"]').click()
        self.page.locator("#studio-retry").wait_for()
        self.page.unroute(pattern)
        self.page.locator("#studio-retry").click()
        self.page.locator("html[lang=fr-FR]").wait_for()
        self.assertEqual(self.page.evaluate("localStorage.getItem('coacus-locale')"), "fr-FR")
        self.page.reload()
        self.page.locator("html[lang=fr-FR]").wait_for()

    def test_font_failure_does_not_cancel_local_theme(self):
        self.visit("windows-xp")
        self.assertTrue(self.page.locator("#studio-feedback").is_hidden())
        self.assertEqual(self.page.locator("#stage").evaluate("e => getComputedStyle(e).getPropertyValue('--bg').trim()"), "#3A6EA5")

    def test_effects_stop_in_comparison_and_system_reduce(self):
        self.visit("fluid-liquid-morph", "painel")
        canvas = self.page.locator("canvas.fx-liquid-canvas")
        canvas.wait_for()
        self.assertTrue(canvas.evaluate("e => e.height <= document.querySelector('#stage').clientHeight"))
        self.page.locator("#compare-trigger").click()
        canvas.wait_for(state="detached")
        self.page.keyboard.press("Escape")
        canvas.wait_for()
        self.page.emulate_media(reduced_motion="reduce")
        canvas.wait_for(state="detached")
        self.assertEqual(self.page.locator("#stage").get_attribute("data-motion-active"), "false")
        self.page.emulate_media(reduced_motion="no-preference")
        canvas.wait_for()
        self.page.locator("#effects-toggle").click()
        canvas.wait_for(state="detached")
        self.page.reload()
        self.page.locator('#stage[data-style="fluid-liquid-morph"]').wait_for()
        self.assertTrue(self.page.locator('#effects-toggle[aria-pressed=true]').count())
        self.assertEqual(canvas.count(), 0)

    def test_reduced_scrollytelling_starts_before_the_first_chapter(self):
        self.page.emulate_media(reduced_motion="reduce")
        self.visit("scrollytelling", "painel")
        self.assertEqual(self.page.locator("#stage").evaluate("e => e.scrollTop"), 0)
        self.assertEqual(self.page.locator("#stage").evaluate("e => getComputedStyle(e).scrollSnapType"), "none")

    def test_comparison_preserves_live_chapter_scroll(self):
        self.visit("scrollytelling", "painel")
        stage = self.page.locator('#stage[data-fx="on"]')
        stage.wait_for()
        stage.evaluate("e => e.scrollTo({top:500,behavior:'instant'})")
        before = stage.evaluate("e => e.scrollTop")
        self.assertGreater(before, 0)
        self.page.locator("#compare-trigger").click()
        self.page.locator("#compare-results iframe").first.wait_for()
        self.page.keyboard.press("Escape")
        stage.wait_for()
        self.assertAlmostEqual(stage.evaluate("e => e.scrollTop"), before, delta=2)

    def test_comparison_is_static_and_keeps_live_state(self):
        self.visit(view="painel")
        self.page.locator("#compare-trigger").click()
        dialog = self.page.locator("#compare-dialog")
        dialog.locator("iframe").first.wait_for()
        self.assertEqual(dialog.locator("iframe[inert]").count(), 2)
        for frame in dialog.locator("iframe").all():
            srcdoc = frame.get_attribute("srcdoc")
            self.assertIn('id="stage"', srcdoc)
            self.assertIn('id="view-painel" role="tabpanel"', srcdoc)
            self.assertNotIn("<script", srcdoc)
        self.page.keyboard.press("Escape")
        self.assertEqual(self.page.evaluate("document.activeElement.id"), "compare-trigger")
        self.assertEqual(self.page.locator("#stage").get_attribute("data-style"), "nordic")


if __name__ == "__main__":
    unittest.main()
