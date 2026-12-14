"""Exercise the examples pilot and theme transition in a real browser."""

import unittest
from threading import Event

from playwright.sync_api import expect, sync_playwright

from chromium_runtime import chromium_executable
from test_studio import QuietHandler, gallery_server


PILOT = ("nordic", "windows-xp", "terminal-tui", "editorial-archive-luxury")
EXAMPLES = ("dialogos", "login", "documento", "estados")


class ExamplesTest(unittest.TestCase):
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
        context = self.browser.new_context(locale="pt-BR", viewport={"width": 320, "height": 740})
        self.addCleanup(context.close)
        context.route("https://**", lambda route: route.abort())
        context.add_init_script("localStorage.setItem('coacus-welcome-tour', 'true')")
        self.page = context.new_page()
        self.page.set_default_timeout(6000)

    def open_example(self, theme="nordic", example="dialogos"):
        self.page.goto(f"{self.url}/#{theme}/exemplos/{example}")
        self.wait_for_example(theme, example)

    def wait_for_example(self, theme, example):
        scene = self.page.locator(f'#stage[data-style="{theme}"] [data-example="{example}"]')
        scene.wait_for()
        return scene

    def test_pilot_scenes_fit_both_appearances_on_mobile_and_desktop(self):
        self.open_example()
        first_backgrounds = set()
        for theme in PILOT:
            self.page.evaluate("theme => location.hash = `#${theme}/exemplos/dialogos`", theme)
            self.wait_for_example(theme, "dialogos")
            first_backgrounds.add(self.page.locator("#stage").evaluate(
                "stage => getComputedStyle(stage).getPropertyValue('--bg').trim()"
            ))
            alternate = self.page.locator('#appearance-options [value="alternate"]')
            for appearance in ("default", "alternate"):
                if appearance == "alternate":
                    expect(alternate).to_be_enabled()
                    alternate.click()
                    expect(self.page.locator("#stage")).to_have_attribute("data-variant", "alternate")
                for example in EXAMPLES:
                    self.page.locator("#example-picker").select_option(example)
                    scene = self.wait_for_example(theme, example)
                    for width in (320, 1280):
                        self.page.set_viewport_size({"width": width, "height": 740})
                        with self.subTest(theme=theme, appearance=appearance, example=example, width=width):
                            self.page.wait_for_function(
                                "scene => scene.scrollWidth <= scene.clientWidth + 1",
                                arg=scene.element_handle(), timeout=2000,
                            )
                        expect(scene.locator("h1").first).to_be_visible()
        self.assertGreaterEqual(len(first_backgrounds), 3)

    def test_dialog_focus_and_static_comparison(self):
        self.open_example()
        trigger = self.page.locator("#example-open-delete")
        trigger.click()
        expect(self.page.locator("#example-dialog")).to_be_visible()
        expect(self.page.locator("#example-dialog-cancel")).to_be_focused()
        self.page.keyboard.press("Escape")
        expect(trigger).to_be_focused()
        self.page.locator("#example-open-edit").click()
        field = self.page.locator("#example-project-name")
        expect(field).to_be_focused()
        field.fill("Mudança cancelada")
        self.page.locator("#example-dialog-cancel").click()
        expect(self.page.locator(".example-preview-value")).to_contain_text("Atlas visual")
        self.page.locator("#example-open-edit").click()
        expect(field).to_have_value("")
        field.fill("Mudança descartada pelo Escape")
        self.page.keyboard.press("Escape")
        self.page.locator("#example-open-edit").click()
        expect(field).to_have_value("")
        field.fill("Protótipo")
        self.page.locator("#example-dialog-confirm").click()
        expect(self.page.locator("#example-dialog")).to_be_hidden()
        expect(self.page.locator("#example-dialog-status")).to_contain_text("Ação concluída")
        self.page.locator("#compare-trigger").click()
        previews = self.page.locator("#compare-results iframe")
        expect(previews).to_have_count(2)
        for preview in previews.all():
            expect(preview.content_frame.locator(".example-dialog-static")).to_contain_text("Protótipo")
            expect(preview.content_frame.locator("dialog")).to_have_count(0)

    def test_login_draft_and_history_survive_theme_change(self):
        self.open_example(example="login")
        page = self.page
        page.locator("#example-email").fill("inválido")
        page.locator("#example-login-submit").click()
        expect(page.locator("#example-email")).to_be_focused()
        expect(page.locator("#example-email")).to_have_attribute("aria-invalid", "true")
        page.locator("#example-email").fill("teste@example.com")
        page.locator("#next").click()
        page.wait_for_function("document.querySelector('#stage').dataset.style !== 'nordic'")
        expect(page.locator("#example-email")).to_have_value("teste@example.com")
        self.assertTrue(page.url.endswith("/exemplos/login"))
        page.locator("#example-login-submit").click()
        expect(page.locator("#example-login-status")).to_contain_text("sucesso")
        page.locator("#example-picker").select_option("estados")
        page.go_back()
        expect(page.locator("#example-email")).to_have_value("teste@example.com")

    def test_tall_scenes_fit_both_static_previews(self):
        for example, bottom in (("documento", ".example-reader table"), ("login", "#example-login-submit")):
            self.open_example("editorial-archive-luxury", example)
            self.page.locator("#compare-trigger").click()
            previews = self.page.locator("#compare-results iframe")
            expect(previews).to_have_count(2)
            for preview in previews.all():
                preview.content_frame.locator(bottom).wait_for()
                expect(preview).to_have_attribute("sandbox", "allow-same-origin")
                self.page.wait_for_function("""({frame, bottom}) => {
                  const element = frame.contentDocument.querySelector(bottom);
                  return element && element.getBoundingClientRect().bottom <= frame.clientHeight;
                }""", arg={"frame": preview.element_handle(), "bottom": bottom})
            self.page.keyboard.press("Escape")

    def test_theme_transition_is_decorative_and_respects_pause(self):
        self.open_example()
        page = self.page
        page.evaluate("""() => {
          window.pilotTransitions = [];
          new MutationObserver((records) => {
            for (const record of records) {
              for (const layer of record.addedNodes) {
                if (layer.classList?.contains('theme-transition')) {
                  window.pilotTransitions.push({
                    currentTheme: document.querySelector('#stage').dataset.style,
                    pointerEvents: getComputedStyle(layer).pointerEvents,
                  });
                }
              }
            }
          }).observe(document.body, { childList: true });
        }""")
        page.locator("#next").click()
        page.wait_for_function("window.pilotTransitions.length === 1")
        observed = page.evaluate("window.pilotTransitions[0]")
        self.assertNotEqual(observed["currentTheme"], "nordic")
        self.assertEqual(observed["pointerEvents"], "none")
        page.locator("#effects-toggle").click()
        expect(page.locator(".theme-transition")).to_have_count(0)
        page.locator("#prev").click()
        self.wait_for_example("nordic", "dialogos")
        self.assertEqual(page.evaluate("window.pilotTransitions.length"), 1)

    def test_slow_theme_preserves_scene_and_latest_navigation(self):
        requested = Event()
        release = Event()

        class SlowThemeHandler(QuietHandler):
            def do_GET(self):
                if self.path.startswith("/styles/windows-xp.css?"):
                    requested.set()
                    release.wait(timeout=8)
                    return
                super().do_GET()

        with gallery_server(handler=SlowThemeHandler) as url:
            try:
                self.page.goto(f"{url}/#nordic/exemplos/dialogos")
                self.wait_for_example("nordic", "dialogos")
                self.page.evaluate("location.hash = '#windows-xp/exemplos/dialogos'")
                self.assertTrue(requested.wait(timeout=4))
                expect(self.page.locator("#studio-message")).to_contain_text("Carregando")
                expect(self.page.locator('#stage[data-style="nordic"] #example-picker')).to_be_enabled()
                self.page.locator("#example-picker").select_option("documento")
                self.page.evaluate("location.hash = '#terminal-tui/exemplos/documento'")
                self.wait_for_example("terminal-tui", "documento")
                self.assertTrue(self.page.url.endswith("#terminal-tui/exemplos/documento"))
            finally:
                release.set()

    def test_loading_state_uses_the_theme_progress_vocabulary(self):
        self.page.emulate_media(reduced_motion="reduce")
        self.open_example(theme="terminal-tui", example="estados")
        self.page.locator("#example-show-loading").click()
        loader = self.page.locator(".example-loader")
        expect(loader).to_be_visible()
        expect(loader).to_have_attribute("role", "progressbar")
        expect(loader).to_have_attribute("data-kind", "ascii")
        # Reduced motion holds a static value instead of a running bar.
        expect(loader).to_have_attribute("aria-valuenow", "60")
        expect(loader.locator(".loader-ascii")).to_contain_text("█")
        expect(loader.locator(".loader-ascii")).to_contain_text("░")
        for theme, kind, cells in (("windows-xp", "cells", 22), ("web-brutalism", "cells", 20), ("steampunk", "dial", 0)):
            self.page.evaluate("theme => location.hash = `#${theme}/exemplos/estados`", theme)
            self.wait_for_example(theme, "estados")
            with self.subTest(theme=theme):
                expect(loader).to_have_attribute("data-kind", kind)
                expect(loader.locator(".loader-cells i")).to_have_count(cells)
                if cells:
                    expect(loader.locator(".loader-cells i[data-on]")).to_have_count(int(cells * 0.6))
        self.page.locator("#example-show-empty").click()
        expect(loader).to_be_hidden()

    def test_loading_bar_advances_in_steps_when_motion_is_allowed(self):
        self.page.emulate_media(reduced_motion="no-preference")
        self.open_example(theme="web-brutalism", example="estados")
        self.page.locator("#example-show-error").click()
        self.page.locator("#example-recover").click()
        loader = self.page.locator(".example-loader")
        expect(loader).to_be_visible()
        self.page.wait_for_function("document.querySelector('.example-loader').dataset.ticking === 'true'")
        first = int(loader.get_attribute("aria-valuenow"))
        self.page.wait_for_function(
            "value => Number(document.querySelector('.example-loader').getAttribute('aria-valuenow')) > value",
            arg=first,
        )
        # The retry finishes once the transfer reaches 100%.
        expect(self.page.locator(".example-state")).to_have_attribute("data-state", "success", timeout=9000)

    def test_rtl_and_reduced_motion_keep_controls_available(self):
        self.page.emulate_media(reduced_motion="reduce")
        self.open_example(example="estados")
        self.page.locator("#locale-trigger").click()
        self.page.locator('#locale-options [value="ar-SA"]').click()
        expect(self.page.locator("html")).to_have_attribute("dir", "rtl")
        expect(self.page.locator("#example-picker")).to_be_visible()
        self.page.locator("#example-show-error").click()
        expect(self.page.locator(".example-state")).to_have_attribute("data-state", "error")
        self.page.locator("#example-recover").click()
        expect(self.page.locator(".example-state")).to_have_attribute("data-state", "success")
        self.page.locator("#next").click()
        self.page.wait_for_function("document.querySelector('#stage').dataset.style !== 'nordic'")
        expect(self.page.locator(".theme-transition")).to_have_count(0)
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))


if __name__ == "__main__":
    unittest.main()
