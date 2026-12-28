"""Local, offline mouse/keyboard integration check for the SVG wardrobe editor."""
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2] / "backend/v2/cabinet_assets/planner"
HTML = """<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/assistant.css">
<main id="planner-assistant-dialog" data-cell-view>
  <aside class="assistant-drawing">
    <div class="cell-figure-head"><h3>Вид спереди</h3><button class="cell-zoom">Развернуть</button></div>
    <div class="wardrobe-figure"></div><p></p><p></p>
  </aside><div id="form"></div><div id="message"></div>
</main>"""
SETUP = """async ()=>{
 const {newWardrobe,wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
 const {editPartition}=await import('/wardrobe-partition.mjs');
 const {wireCellDrag}=await import('/wardrobe-cells-ui.mjs');
 const {nicheOpenings}=await import('/wardrobe-niches.mjs');
 const {buildCarcass}=await import('/carcass-model.mjs');
 const {wardrobeDrawing}=await import('/wardrobe-drawing.mjs');
 const q=s=>document.querySelector(s);
 const ui=window.ui={step:2,view:'sections',dialog:q('main'),drawing:q('.wardrobe-figure'),form:q('#form'),
   description:q('p'),output:q('#message'),zoom:q('.cell-zoom'),zoomDiagram(){},shelfScopes:{},
   fields:{...newWardrobe(),width:1036,sectionShelves:[1]},activeSection:0,nicheIndex:0,column:0,gapIndex:0,
   render(){this.draw();},changed(){this.draw();},
   draw(){
     this.previewBuilt=buildCarcass(wardrobeSpec(this.fields),{idPrefix:'precision'});
     const selection={editor:true,level:0,column:0,splitLevel:0};
     this.drawing.innerHTML=wardrobeDrawing(this.previewBuilt,'sections',0,null,null,selection).svg;
   },
   height(){return nicheOpenings(this.fields,0)[0].top;},
   split(){
     this.fields=editPartition(this.fields,{section:0,level:0}).fields;
     this.draw();
   }
 };
 wireCellDrag(ui);ui.draw();
}"""


def exercise():
    def serve(route):
        path = urlparse(route.request.url).path
        if path == "/":
            route.fulfill(content_type="text/html", body=HTML,
                          headers={"content-security-policy": "default-src 'self'"})
            return
        file = (ROOT / path[1:]).resolve()
        if ROOT not in file.parents or not file.is_file():
            route.abort()
            return
        types = {".mjs": "text/javascript", ".json": "application/json", ".css": "text/css"}
        route.fulfill(content_type=types.get(file.suffix, "text/javascript"), body=file.read_bytes())

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 900, "height": 780})
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.route("**/*", serve)
        page.goto("https://wardrobe.invalid/")
        page.evaluate(SETUP)
        mouse, keyboard = page.mouse, page.keyboard

        def drag(selector, dx, dy):
            rect = page.locator(selector).first.bounding_box()
            x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
            mouse.move(x, y)
            mouse.down()
            mouse.move(x + dx, y + dy, steps=4)

        def move(selector, dx, dy, mm):
            drag(selector, dx, dy)
            keyboard.type(str(mm))
            keyboard.press("Enter")
            mouse.up()
            assert not errors, errors

        shelf = '[data-drag-mm="height"]'
        page.locator(".drawing-navigation select").select_option("10")
        initial = page.evaluate("ui.height()")
        move(shelf, 0, -11, 153)
        assert page.evaluate("ui.height()") == initial + 153
        move(shelf, 0, 10, 153)
        assert page.evaluate("ui.height()") == initial
        move(shelf, 0, -9, "-21")
        assert page.evaluate("ui.height()") == initial - 21
        move(shelf, 0, 9, "+21")
        assert page.evaluate("ui.height()") == initial
        drag(shelf, 0, -9)
        keyboard.press("Escape")
        mouse.up()
        assert page.evaluate("ui.height()") == initial
        # An unsupported fraction must not be silently rounded to a valid edit.
        move(shelf, 0, -11, "10,5")
        assert page.evaluate("ui.height()") == initial
        drag(shelf, 0, -11)
        mouse.up()
        change = page.evaluate("ui.height()") - initial
        assert change > 0 and change % 10 == 0

        page.evaluate("ui.split()")
        top = page.evaluate("ui.height()")
        drag('[data-post-end="top"]', 0, 5)
        readout = page.locator(".drawing-navigation output")
        assert readout.text_content().startswith("0 мм")
        keyboard.down("Alt")
        assert readout.text_content().startswith("-")
        keyboard.up("Alt")
        assert readout.text_content().startswith("0 мм")
        keyboard.press("Escape")
        mouse.up()
        assert page.evaluate("ui.height()") == top
        move('[data-post-end="top"]', 0, 9, 201)
        assert page.evaluate("ui.height()") == top - 201, page.locator("#message").text_content()
        width = page.evaluate("ui.fields.nicheSplits[0].leftWidth ?? 491")
        move('[data-drag-mm="width"]', 10, 0, 43)
        assert page.evaluate("ui.fields.nicheSplits[0].leftWidth") == width + 43

        def svg_point(x, y):
            return page.evaluate("""([x,y])=>{
              const m=ui.drawing.querySelector("svg").getScreenCTM();
              return [(x-m.e)/m.a,(y-m.f)/m.d,m.a];
            }""", [x, y])

        x, y = 410, 145
        mouse.move(x, y)
        before = svg_point(x, y)
        mouse.wheel(0, -120)
        page.wait_for_function("""document.querySelector('.drawing-navigation [aria-label="Вписать чертёж"]').textContent!=='100%'""")
        after = svg_point(x, y)
        assert after[2] > before[2]
        assert all(abs(a-b) < .01 for a, b in zip(before[:2], after[:2]))
        mouse.down(button="middle")
        mouse.move(x+42, y+18)
        mouse.up(button="middle")
        page.evaluate("ui.draw()")
        after_pan = svg_point(x+42, y+18)
        assert all(abs(a-b) < .01 for a, b in zip(after, after_pan))
        page.get_by_role('button',name='Вписать чертёж',exact=True).click()
        assert svg_point(x, y) == before
        # A change in the wardrobe proportions must refresh the base extent.
        box_width = "ui.drawing.querySelector('svg').viewBox.baseVal.width"
        initial_width = page.evaluate(box_width)
        page.evaluate("ui.fields.width=1536;ui.draw()")
        assert page.evaluate(box_width) > initial_width
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    exercise()
