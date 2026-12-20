"""Run with python tests/browser.py after starting run.py."""

from playwright.sync_api import sync_playwright
import os, re

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)
    errors = []
    for width in [1366, 390]:
        p = b.new_page(viewport={"width": width, "height": 840})
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.set_default_timeout(15000)

        def click(name):
            p.get_by_role("button", name=name, exact=True).click()

        def row(text):
            p.locator(".item").filter(has_text=text).first.click()

        def expect(text):
            p.get_by_text(text, exact=False).first.wait_for()

        p.goto("http://127.0.0.1:3000")
        expect("Operations overview")
        assert p.evaluate("document.documentElement.scrollWidth") == width
        click("Layers")
        p.locator(".layers input").first.uncheck()
        click("Layers")
        click("Expand map")
        click("Zoom in")
        click("Collapse map")
        click("Optimize distribution")
        expect("60 / 60")
        click("Approve distribution")
        row("Kashmere Gate")
        click("Claim pickup")
        expect("Pickup reserved for Kabir")
        row("Kabir")
        click("Confirm pickup")
        expect("Collection confirmed")
        row("Kabir")
        field = p.locator("dialog input")
        pin = re.search(r"[0-9]{4}", p.locator("dialog small").inner_text())[0]
        field.fill("0000")
        click("Confirm delivery")
        expect("Incorrect shelter PIN")
        field.fill(pin)
        click("Confirm delivery")
        expect("Delivery verified")
        click("Shelters")
        row("Kashmere")
        field.fill("10")
        click("Preview changes")
        expect("redirected 8")
        expect("redirected 2")
        click("Approve update")
        expect("Request and assignments updated")
        click("Inventory")
        row("Karol")
        field.fill("25")
        click("Add stock")
        expect("Stock received")
        click("Volunteers")
        row("Aarav")
        expect("In transit")
        click("Demo mode")
        click("Reset scenario")
        click("Reset scenario")
        expect("Scenario restored")
        click("Activity notifications")
        expect("Aarav Singh picked up")
        click("Close")
        # A concurrent donation must invalidate the old form and allow recovery.
        click("Inventory")
        row("Karol")
        field.fill("25")
        other = b.new_page(viewport={"width": width, "height": 840})
        other.goto(p.url)
        other.get_by_role("button", name="Inventory", exact=True).click()
        other.locator(".item").filter(has_text="Karol").first.click()
        other.locator("dialog input").fill("5")
        other.get_by_role("button", name="Add stock", exact=True).click()
        other.get_by_text("Stock received").wait_for()
        other.close()
        p.evaluate("window.dispatchEvent(new Event('focus'))")
        click("Review latest details")
        expect("55 blankets available")
        assert field.input_value() == ""
        field.fill("25")
        click("Add stock")
        expect("150 available")
        p.close()
        print(width, "OK")
    assert not errors, errors
