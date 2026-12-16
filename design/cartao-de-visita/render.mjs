// Renders the business card (cartao.html) for print and for a quick look:
//
//   node design/cartao-de-visita/render.mjs
//
// cartao-de-visita.pdf   2 pages (frente, verso), 96 × 60 mm: 90 × 54 mm + 3 mm bleed
// frente.png / verso.png 600 dpi, with the bleed (for print shops that want images)
// frente.jpg / verso.jpg 600 dpi, trimmed to the card (90 × 54 mm): to show or share
// preview.png            both sides trimmed, side by side
// amazon-frente.jpg / amazon-verso.jpg
//                        for Amazon's business-card uploader (360 Onlineprint): an 85 × 55 mm card
//                        with 2 mm bleed, 89 × 59 mm, the proportions of the grey area it asks to fill
// amazon-encaixe.png     both Amazon images inside the uploader's grey area and red safe line, to check

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { chromium } from "@playwright/test"

const dir = path.dirname(fileURLToPath(import.meta.url))
const url = pathToFileURL(path.join(dir, "cartao.html")).href
const MM = 96 / 25.4 // CSS px per mm

// CHROMIUM_PATH: use an already-installed Chromium instead of the one Playwright downloads
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
try {
  // Print PDF (vector text, sizes taken from @page)
  const page = await browser.newPage()
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await page.pdf({ path: path.join(dir, "cartao-de-visita.pdf"), preferCSSPageSize: true, printBackground: true })

  // 600 dpi images of each side, bleed included
  const hi = await browser.newPage({ deviceScaleFactor: 600 / 96, viewport: { width: 400, height: 600 } })
  await hi.goto(url)
  await hi.evaluate(() => document.fonts.ready)
  // 91 mm isn't a whole number of CSS px: clip just inside the sheet so no white hairline shows at the edges
  for (const [sel, file] of [[".front", "frente.png"], [".back", "verso.png"]]) {
    const box = await hi.locator(sel).boundingBox()
    const clip = { x: Math.ceil(box.x), y: Math.ceil(box.y), width: Math.floor(box.width) - 1, height: Math.floor(box.height) - 1 }
    await hi.screenshot({ path: path.join(dir, file), clip })
    // The card as it will look once cut: the trim box, 3 mm in from the sheet's edge
    const trim = { x: box.x + 3 * MM, y: box.y + 3 * MM, width: 90 * MM, height: 54 * MM }
    await hi.screenshot({ path: path.join(dir, file.replace(".png", ".jpg")), clip: trim, type: "jpeg", quality: 95 })
  }

  // Preview: both trimmed sides on the site's paper
  const pv = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: Math.round(220 * MM), height: Math.round(80 * MM) } })
  await pv.goto(url + "#preview")
  await pv.evaluate(() => document.fonts.ready)
  await pv.screenshot({ path: path.join(dir, "preview.png") })

  // Amazon: same design on an 85 × 55 mm card with 2 mm bleed, at 600 dpi
  const am = await browser.newPage({ deviceScaleFactor: 600 / 96, viewport: { width: 400, height: 600 } })
  await am.goto(url)
  await am.addStyleTag({ content: ":root { --card-w: 85mm; --card-h: 55mm; --bleed: 2mm; }" })
  await am.evaluate(() => document.fonts.ready)
  const amazon = []
  for (const [sel, file] of [[".front", "amazon-frente.jpg"], [".back", "amazon-verso.jpg"]]) {
    // A quarter px in from each edge: no white hairline, and the proportions stay 89:59
    const box = await am.locator(sel).boundingBox()
    const clip = { x: box.x + 0.25, y: box.y + 0.25, width: box.width - 0.5, height: box.height - 0.5 }
    await am.screenshot({ path: path.join(dir, file), clip, type: "jpeg", quality: 95 })
    amazon.push(file)
  }

  // Check: each Amazon image in the uploader's grey area (606 × 402 px in its preview) with its
  // red dotted safe line, measured from a screenshot of the uploader
  const ck = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1340, height: 470 } })
  await ck.setContent(`<body style="margin:0;padding:30px;display:flex;gap:40px;background:#fff">${amazon
    .map(
      (f) => `<div style="position:relative;width:606px;height:402px">
        <img src="data:image/jpeg;base64,${fs.readFileSync(path.join(dir, f)).toString("base64")}" style="display:block;width:100%;height:100%;object-fit:cover">
        <div style="position:absolute;left:25.5px;right:24px;top:16.5px;bottom:15.5px;border:2px dotted #e3342f"></div>
      </div>`,
    )
    .join("")}</body>`)
  await ck.waitForLoadState("load")
  await ck.screenshot({ path: path.join(dir, "amazon-encaixe.png") })
} finally {
  await browser.close()
}
console.log("ok:", dir)
