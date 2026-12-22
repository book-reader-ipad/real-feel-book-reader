import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const OUT = path.resolve('public/samples');
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Real 8-page PDF Monograph with color plates, diagrams, and charts
// ---------------------------------------------------------------------------
async function createSamplePdf() {
  const doc = await PDFDocument.create();
  doc.setTitle('A Field Guide to Quiet Reading');
  doc.setAuthor('Clara Hollis');
  doc.setSubject('Typography, light, paper contrast, and digital reading craft');

  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = 595;
  const H = 842;

  const drawWrapped = (page, text, x, y, maxW, font, size, lineH, color) => {
    const words = text.split(' ');
    let line = '';
    let curY = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > maxW && line) {
        page.drawText(line, { x, y: curY, size, font, color });
        curY -= lineH;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      page.drawText(line, { x, y: curY, size, font, color });
      curY -= lineH;
    }
    return curY;
  };

  const addHeaderFooter = (page, chapterLabel, pageNum, total) => {
    page.drawText(chapterLabel.toUpperCase(), {
      x: 56,
      y: H - 40,
      size: 7.5,
      font: sansBold,
      color: rgb(0.45, 0.43, 0.39),
    });
    page.drawLine({
      start: { x: 56, y: H - 48 },
      end: { x: W - 56, y: H - 48 },
      thickness: 0.6,
      color: rgb(0.84, 0.81, 0.76),
    });
    page.drawLine({
      start: { x: 56, y: 52 },
      end: { x: W - 56, y: 52 },
      thickness: 0.5,
      color: rgb(0.86, 0.83, 0.78),
    });
    page.drawText('A Field Guide to Quiet Reading', {
      x: 56,
      y: 36,
      size: 8.5,
      font: serifItalic,
      color: rgb(0.45, 0.43, 0.39),
    });
    page.drawText(`${pageNum} / ${total}`, {
      x: W - 88,
      y: 36,
      size: 8.5,
      font: sans,
      color: rgb(0.4, 0.38, 0.35),
    });
  };

  const total = 8;

  // Page 1: Editorial Cover Plate
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.082, 0.259, 0.231) });
    // Subtle blind rule frame
    p.drawRectangle({
      x: 34,
      y: 34,
      width: W - 68,
      height: H - 68,
      borderColor: rgb(0.88, 0.83, 0.72),
      borderWidth: 1,
      opacity: 0.45,
    });
    p.drawRectangle({
      x: 42,
      y: 42,
      width: W - 84,
      height: H - 84,
      borderColor: rgb(0.88, 0.83, 0.72),
      borderWidth: 0.5,
      opacity: 0.28,
    });

    p.drawText('FOLIO ARCHIVAL MONOGRAPH  ·  NO. 01', {
      x: 72,
      y: H - 108,
      size: 9,
      font: sansBold,
      color: rgb(0.87, 0.78, 0.58),
    });

    p.drawText('A Field Guide', {
      x: 72,
      y: H - 208,
      size: 48,
      font: serifBold,
      color: rgb(0.97, 0.96, 0.93),
    });
    p.drawText('to Quiet Reading', {
      x: 72,
      y: H - 262,
      size: 48,
      font: serifItalic,
      color: rgb(0.93, 0.89, 0.80),
    });

    p.drawLine({
      start: { x: 72, y: H - 294 },
      end: { x: 190, y: H - 294 },
      thickness: 2,
      color: rgb(0.79, 0.44, 0.29),
    });

    p.drawText('Typography, paper luminance, eye comfort,', {
      x: 72,
      y: H - 332,
      size: 16,
      font: serif,
      color: rgb(0.86, 0.88, 0.85),
    });
    p.drawText('and the architecture of calm digital books.', {
      x: 72,
      y: H - 355,
      size: 16,
      font: serif,
      color: rgb(0.86, 0.88, 0.85),
    });

    // Color plate geometric botanical sun/horizon artwork (great for testing Original Colors!)
    const px = 72;
    const py = 170;
    const pw = W - 144;
    const ph = 240;
    p.drawRectangle({ x: px, y: py, width: pw, height: ph, color: rgb(0.96, 0.93, 0.86) });
    p.drawCircle({ x: px + pw * 0.62, y: py + ph * 0.62, size: 62, color: rgb(0.84, 0.43, 0.26) });
    p.drawCircle({ x: px + pw * 0.62, y: py + ph * 0.62, size: 42, color: rgb(0.94, 0.68, 0.34) });
    p.drawRectangle({ x: px, y: py, width: pw, height: 86, color: rgb(0.14, 0.34, 0.31) });
    p.drawRectangle({ x: px, y: py + 62, width: pw * 0.65, height: 34, color: rgb(0.24, 0.48, 0.43) });
    p.drawRectangle({ x: px + 26, y: py + 110, width: 120, height: 8, color: rgb(0.16, 0.22, 0.25) });
    p.drawRectangle({ x: px + 26, y: py + 126, width: 84, height: 5, color: rgb(0.55, 0.45, 0.33) });

    p.drawText('CLARA HOLLIS', {
      x: 72,
      y: 112,
      size: 12,
      font: sansBold,
      color: rgb(0.96, 0.94, 0.89),
    });
    p.drawText('Sample Edition · Bundled locally for Folio Reader', {
      x: 72,
      y: 90,
      size: 9.5,
      font: serifItalic,
      color: rgb(0.76, 0.82, 0.79),
    });
  }

  // Page 2: Contents & Preface
  {
    const p = doc.addPage([W, H]);
    addHeaderFooter(p, 'Preface & Contents', 2, total);

    p.drawText('Contents', { x: 56, y: H - 102, size: 28, font: serifBold, color: rgb(0.12, 0.14, 0.15) });
    const toc = [
      ['01', 'Why Quiet Interfaces Matter', '3'],
      ['02', 'Luminance, Sepia & Night Inversion', '4'],
      ['03', 'Optical Measure, Leading & Margins', '5'],
      ['04', 'Color Plate: Ambient Light Spectrum', '6'],
      ['05', 'Annotating Without Clutter', '7'],
      ['06', 'A Private Archive That Lasts', '8'],
    ];
    let y = H - 150;
    for (const [num, title, pg] of toc) {
      p.drawText(num, { x: 56, y, size: 10.5, font: sansBold, color: rgb(0.08, 0.36, 0.32) });
      p.drawText(title, { x: 92, y, size: 13, font: serif, color: rgb(0.15, 0.16, 0.17) });
      p.drawText(pg, { x: W - 72, y, size: 11, font: sans, color: rgb(0.35, 0.34, 0.32) });
      p.drawLine({
        start: { x: 92, y: y - 10 },
        end: { x: W - 56, y: y - 10 },
        thickness: 0.4,
        color: rgb(0.86, 0.84, 0.80),
      });
      y -= 34;
    }

    p.drawText('A Note on This Sample', {
      x: 56,
      y: H - 405,
      size: 20,
      font: serifBold,
      color: rgb(0.12, 0.14, 0.15),
    });

    let py = H - 438;
    const paras = [
      'This monograph is a real multi-page PDF generated locally with vector typography and color plates. It exists so you can explore every PDF feature in Folio right away — pinch or button zoom, fit-to-width versus fit-to-page, continuous scrolling versus single-page swiping, text search, bookmarking, and Apple Pencil ink strokes that remain aligned across zoom levels.',
      'Try toggling Night Mode inside the Appearance menu while viewing Page 1 or Page 6. Notice how Folio applies CSS inversion only to the rendered page surface while leaving toolbars in their own theme. Then tap "Original colours" right in the floating bar to inspect photographs and color diagrams in their true hues.',
      'Everything inside this reader stays strictly on your device. Closing this book and reopening it returns you directly to the same passage you left.',
    ];
    for (const para of paras) {
      py = drawWrapped(p, para, 56, py, W - 112, serif, 12.2, 20, rgb(0.18, 0.18, 0.17));
      py -= 14;
    }

    // Callout box
    p.drawRectangle({ x: 56, y: 120, width: W - 112, height: 82, color: rgb(0.95, 0.94, 0.90) });
    p.drawRectangle({ x: 56, y: 120, width: 3.5, height: 82, color: rgb(0.08, 0.36, 0.32) });
    p.drawText('TRY THIS IN FOLIO', {
      x: 74,
      y: 180,
      size: 8.5,
      font: sansBold,
      color: rgb(0.08, 0.36, 0.32),
    });
    drawWrapped(
      p,
      'Tap the center of the page to hide the floating toolbar and experience full distraction-free reading. Tap again to reveal navigation, search, bookmarking, and appearance controls.',
      74,
      160,
      W - 150,
      serifItalic,
      11.5,
      17,
      rgb(0.24, 0.23, 0.21),
    );
  }

  // Page 3: Chapter 1
  {
    const p = doc.addPage([W, H]);
    addHeaderFooter(p, '01 · Why Quiet Interfaces Matter', 3, total);
    p.drawText('CHAPTER ONE', { x: 56, y: H - 96, size: 9, font: sansBold, color: rgb(0.08, 0.36, 0.32) });
    p.drawText('Why Quiet Interfaces Matter', {
      x: 56,
      y: H - 130,
      size: 28,
      font: serifBold,
      color: rgb(0.11, 0.12, 0.13),
    });
    p.drawLine({
      start: { x: 56, y: H - 148 },
      end: { x: 118, y: H - 148 },
      thickness: 1.5,
      color: rgb(0.79, 0.44, 0.29),
    });

    let y = H - 186;
    const body = [
      'A printed paperback never asks for your email address. It does not pulse a notification badge beside chapter four, and it never rearranges the margins because a server updated a template overnight. The physical book succeeded for five centuries partly because it solved a psychological problem: holding attention still.',
      'When digital readers mimic newsfeeds or dashboards, every pixel competes with the sentence. A reader should never feel watched by analytics pipelines or pressured by engagement streaks. Tools that serve deep comprehension withdraw into the background the instant reading begins.',
      'Translucent floating chrome solves a subtle spatial puzzle. When controls appear on demand over the page with soft optical blur, the brain immediately grasps that the document itself occupies the primary plane. When dismissed, nothing shifts, no scroll offset jumps, and the eye stays anchored to the exact word.',
      'Silence in software is not absence; it is discipline. Every button omitted gives a small fraction of calm back to the paragraph.',
    ];
    for (const para of body) {
      y = drawWrapped(p, para, 56, y, W - 112, serif, 12.6, 21.5, rgb(0.17, 0.17, 0.16));
      y -= 16;
    }

    // Pull quote
    p.drawText('“Good typography disappears. Great reading software disappears even further —', {
      x: 78,
      y: y - 24,
      size: 13.5,
      font: serifItalic,
      color: rgb(0.08, 0.36, 0.32),
    });
    p.drawText('leaving only the author, the margin, and the thought between them.”', {
      x: 78,
      y: y - 44,
      size: 13.5,
      font: serifItalic,
      color: rgb(0.08, 0.36, 0.32),
    });
  }

  // Page 4: Chapter 2 - Night mode & luminance swatches
  {
    const p = doc.addPage([W, H]);
    addHeaderFooter(p, '02 · Luminance & Themes', 4, total);
    p.drawText('CHAPTER TWO', { x: 56, y: H - 96, size: 9, font: sansBold, color: rgb(0.08, 0.36, 0.32) });
    p.drawText('Luminance, Sepia & Night Inversion', {
      x: 56,
      y: H - 130,
      size: 25,
      font: serifBold,
      color: rgb(0.11, 0.12, 0.13),
    });

    let y = H - 178;
    y = drawWrapped(
      p,
      'Eyes adapt to ambient brightness, not absolute hex codes. Crisp daylight reading favors dark graphite ink on white paper; dim evening rooms reward warm parchment tones and attenuated contrast that prevents halation around serif strokes.',
      56,
      y,
      W - 112,
      serif,
      12.4,
      21,
      rgb(0.17, 0.17, 0.16),
    );
    y -= 28;

    const swatches = [
      { name: 'Light', bg: [1, 1, 1], fg: [0.13, 0.13, 0.13], hex: '#FFFFFF / #222222' },
      { name: 'Sepia', bg: [0.957, 0.925, 0.847], fg: [0.357, 0.275, 0.212], hex: '#F4ECD8 / #5B4636' },
      { name: 'Warm night', bg: [0.098, 0.09, 0.078], fg: [0.839, 0.773, 0.659], hex: '#191714 / #D6C5A8' },
      { name: 'Dark', bg: [0.071, 0.071, 0.071], fg: [0.878, 0.878, 0.878], hex: '#121212 / #E0E0E0' },
      { name: 'Pure black', bg: [0, 0, 0], fg: [0.8, 0.8, 0.8], hex: '#000000 / #CCCCCC' },
    ];
    for (let i = 0; i < swatches.length; i++) {
      const s = swatches[i];
      const boxY = y - i * 68 - 54;
      p.drawRectangle({
        x: 56,
        y: boxY,
        width: W - 112,
        height: 54,
        color: rgb(s.bg[0], s.bg[1], s.bg[2]),
        borderColor: rgb(0.75, 0.73, 0.69),
        borderWidth: 0.7,
      });
      p.drawText('Aa  The quick brown fox jumps over quiet hills.', {
        x: 78,
        y: boxY + 21,
        size: 13.5,
        font: serif,
        color: rgb(s.fg[0], s.fg[1], s.fg[2]),
      });
      p.drawText(`${s.name} · ${s.hex}`, {
        x: W - 210,
        y: boxY + 22,
        size: 8.5,
        font: sansBold,
        color: rgb(s.fg[0], s.fg[1], s.fg[2]),
      });
    }

    drawWrapped(
      p,
      'Note on PDF Night Mode: Fixed-layout pages cannot re-style individual text runs without breaking typography and equations. Folio applies CSS filter: invert(1) hue-rotate(180deg) strictly to the page canvas, keeping toolbars untouched and offering a one-tap Original colours switch whenever photographs or figures appear.',
      56,
      192,
      W - 112,
      serifItalic,
      11.2,
      18,
      rgb(0.28, 0.27, 0.25),
    );
  }

  // Page 5: Chapter 3 - Typographic rhythm chart
  {
    const p = doc.addPage([W, H]);
    addHeaderFooter(p, '03 · Optical Measure & Leading', 5, total);
    p.drawText('CHAPTER THREE', { x: 56, y: H - 96, size: 9, font: sansBold, color: rgb(0.08, 0.36, 0.32) });
    p.drawText('Optical Measure, Leading & Margins', {
      x: 56,
      y: H - 130,
      size: 25,
      font: serifBold,
      color: rgb(0.11, 0.12, 0.13),
    });

    let y = H - 178;
    const paras = [
      'Classic book design places 55 to 72 characters on each line. Lines wider than eighty characters force the eye to swing awkwardly across the return sweep, increasing the chance of rereading the same line twice.',
      'For reflowable EPUB and plain text files on an iPad, Georgia at 20px with a line height of 1.8 creates generous vertical breathing room. Each paragraph sits in open space without demanding rigid box borders.',
    ];
    for (const para of paras) {
      y = drawWrapped(p, para, 56, y, W - 112, serif, 12.4, 21, rgb(0.17, 0.17, 0.16));
      y -= 14;
    }

    // Visual diagram: line-height comparison bars
    p.drawText('Figure 3.1 — Reading Comfort Index by Line Height (Relative Score)', {
      x: 56,
      y: y - 16,
      size: 10,
      font: sansBold,
      color: rgb(0.22, 0.22, 0.20),
    });
    const chartY = y - 220;
    p.drawRectangle({
      x: 56,
      y: chartY,
      width: W - 112,
      height: 185,
      color: rgb(0.96, 0.95, 0.92),
      borderColor: rgb(0.84, 0.82, 0.78),
      borderWidth: 0.7,
    });
    const bars = [
      { label: '1.15×', val: 0.42, color: rgb(0.75, 0.34, 0.28) },
      { label: '1.40×', val: 0.72, color: rgb(0.84, 0.56, 0.25) },
      { label: '1.65×', val: 0.90, color: rgb(0.18, 0.52, 0.46) },
      { label: '1.80×', val: 0.96, color: rgb(0.08, 0.36, 0.32) },
      { label: '2.20×', val: 0.68, color: rgb(0.32, 0.46, 0.58) },
    ];
    bars.forEach((bar, i) => {
      const bx = 92 + i * 86;
      const bh = bar.val * 120;
      p.drawRectangle({ x: bx, y: chartY + 34, width: 46, height: bh, color: bar.color });
      p.drawText(bar.label, { x: bx + 8, y: chartY + 16, size: 9.5, font: sansBold, color: rgb(0.22, 0.22, 0.2) });
      p.drawText(`${Math.round(bar.val * 100)}`, {
        x: bx + 15,
        y: chartY + 40 + bh,
        size: 8.5,
        font: sansBold,
        color: rgb(0.25, 0.25, 0.25),
      });
    });

    drawWrapped(
      p,
      'Note: Generous side margins turn an 11-inch or 13-inch iPad landscape screen into a poised two-hand reading spread rather than a stretched document wall.',
      56,
      195,
      W - 112,
      serif,
      11.8,
      19.5,
      rgb(0.24, 0.24, 0.22),
    );
  }

  // Page 6: Color Plate (specifically awesome for Original Colors toggle!)
  {
    const p = doc.addPage([W, H]);
    addHeaderFooter(p, '04 · Color Plate — Daylight Spectrum', 6, total);
    p.drawText('COLOR PLATE IV', { x: 56, y: H - 96, size: 9, font: sansBold, color: rgb(0.79, 0.35, 0.22) });
    p.drawText('Ambient Light & Chromatic Balance', {
      x: 56,
      y: H - 130,
      size: 25,
      font: serifBold,
      color: rgb(0.11, 0.12, 0.13),
    });

    // Rich landscape composition with distinct natural colors
    const x = 56;
    const y = 310;
    const w = W - 112;
    const h = 360;
    // Sky bands
    p.drawRectangle({ x, y: y + 240, width: w, height: 120, color: rgb(0.19, 0.38, 0.56) });
    p.drawRectangle({ x, y: y + 170, width: w, height: 70, color: rgb(0.39, 0.59, 0.72) });
    p.drawRectangle({ x, y: y + 120, width: w, height: 50, color: rgb(0.92, 0.72, 0.49) });
    // Sun
    p.drawCircle({ x: x + w * 0.72, y: y + 190, size: 54, color: rgb(0.98, 0.87, 0.52) });
    // Distant hills
    p.drawCircle({ x: x + 110, y: y + 30, width: 140, size: 145, color: rgb(0.24, 0.45, 0.42) });
    p.drawCircle({ x: x + 360, y: y - 10, size: 170, color: rgb(0.14, 0.31, 0.29) });
    // Water band mask
    p.drawRectangle({ x, y, width: w, height: 95, color: rgb(0.11, 0.25, 0.32) });
    // Shimmer reflection
    p.drawRectangle({ x: x + w * 0.62, y: y + 66, width: 96, height: 6, color: rgb(0.97, 0.84, 0.49) });
    p.drawRectangle({ x: x + w * 0.65, y: y + 50, width: 64, height: 4, color: rgb(0.95, 0.76, 0.42) });
    p.drawRectangle({ x: x + w * 0.68, y: y + 36, width: 38, height: 3, color: rgb(0.89, 0.64, 0.35) });
    // Botanical accent square
    p.drawRectangle({ x: x + 28, y: y + 26, width: 16, height: 42, color: rgb(0.81, 0.37, 0.24) });
    p.drawRectangle({ x: x + 52, y: y + 26, width: 16, height: 42, color: rgb(0.93, 0.69, 0.24) });
    p.drawRectangle({ x: x + 76, y: y + 26, width: 16, height: 42, color: rgb(0.25, 0.62, 0.47) });
    p.drawRectangle({ x: x + 100, y: y + 26, width: 16, height: 42, color: rgb(0.32, 0.56, 0.84) });

    drawWrapped(
      p,
      'This plate intentionally mixes cerulean blue, sunlit ochre, pine green, coral red, and deep slate water. Turn on Night Mode in the Appearance menu, then tap "Original colours" in the floating top toolbar to verify how photographs and diagrams return instantaneously to their true colors.',
      56,
      270,
      W - 112,
      serif,
      12.2,
      20,
      rgb(0.18, 0.18, 0.17),
    );
  }

  // Page 7: Chapter 5 - Marginalia & Apple Pencil
  {
    const p = doc.addPage([W, H]);
    addHeaderFooter(p, '05 · Annotating Without Clutter', 7, total);
    p.drawText('CHAPTER FIVE', { x: 56, y: H - 96, size: 9, font: sansBold, color: rgb(0.08, 0.36, 0.32) });
    p.drawText('Annotating Without Clutter', {
      x: 56,
      y: H - 130,
      size: 26,
      font: serifBold,
      color: rgb(0.11, 0.12, 0.13),
    });

    let y = H - 182;
    const paras = [
      'A margin note is a conversation across time. When you underline a sentence or sketch a quick arrow with Apple Pencil, those marks belong to the passage itself — not to a particular screen size or zoom factor.',
      'Folio stores every ink stroke in normalized coordinates from 0 to 1 relative to the rendered PDF page width and height. Whether you rotate your iPad from portrait to landscape, pinch to 180% zoom, or switch from continuous scroll to single-page swipe, every circle, bracket, and highlighter stroke stays glued precisely to the words underneath.',
      'Try tapping the Pencil icon in the floating top bar to sketch in the wide margin area below, then zoom in and out to watch your marks track seamlessly.',
    ];
    for (const para of paras) {
      y = drawWrapped(p, para, 56, y, W - 112, serif, 12.4, 21, rgb(0.17, 0.17, 0.16));
      y -= 14;
    }

    // Open ruled sketching area
    p.drawRectangle({
      x: 56,
      y: 130,
      width: W - 112,
      height: 290,
      color: rgb(0.985, 0.98, 0.965),
      borderColor: rgb(0.84, 0.81, 0.76),
      borderWidth: 0.8,
    });
    for (let ly = 165; ly <= 385; ly += 28) {
      p.drawLine({
        start: { x: 80, y: ly },
        end: { x: W - 80, y: ly },
        thickness: 0.4,
        color: rgb(0.88, 0.86, 0.81),
      });
    }
    p.drawText('MARGIN SKETCHPAD  ·  TRY APPLE PENCIL OR POINTER INK HERE', {
      x: 80,
      y: 398,
      size: 8.5,
      font: sansBold,
      color: rgb(0.45, 0.43, 0.39),
    });
  }

  // Page 8: Colophon
  {
    const p = doc.addPage([W, H]);
    addHeaderFooter(p, '06 · Colophon', 8, total);
    p.drawText('CHAPTER SIX', { x: 56, y: H - 96, size: 9, font: sansBold, color: rgb(0.08, 0.36, 0.32) });
    p.drawText('A Private Archive That Lasts', {
      x: 56,
      y: H - 130,
      size: 26,
      font: serifBold,
      color: rgb(0.11, 0.12, 0.13),
    });

    let y = H - 182;
    const paras = [
      'Your library belongs on your hardware. Files stay inside your iPad Files app or iCloud Drive, and Folio remembers your reading progress by fingerprinting each book locally in the browser.',
      'Only when you explicitly select "Keep offline" are the book bytes copied into IndexedDB. At any moment you can export a clean, human-readable JSON archive containing your bookmarks, highlights, notes, ink strokes, and reading sessions — or erase either the saved copy or its reading history independently.',
      'Reading is a private room. Close the door, turn a page, and take your time.',
    ];
    for (const para of paras) {
      y = drawWrapped(p, para, 56, y, W - 112, serif, 12.4, 21.5, rgb(0.17, 0.17, 0.16));
      y -= 16;
    }

    p.drawLine({
      start: { x: 56, y: 240 },
      end: { x: W - 56, y: 240 },
      thickness: 0.6,
      color: rgb(0.84, 0.81, 0.76),
    });
    p.drawText('COLOPHON', { x: 56, y: 214, size: 8.5, font: sansBold, color: rgb(0.08, 0.36, 0.32) });
    drawWrapped(
      p,
      'Set in Times Roman & Helvetica standard PDF faces with embedded vector plates. Generated locally as a built-in sample edition for Folio — Private Book Reader for iPad and Web.',
      56,
      194,
      W - 112,
      serifItalic,
      10.8,
      17,
      rgb(0.38, 0.36, 0.33),
    );
  }

  const bytes = await doc.save();
  fs.writeFileSync(path.join(OUT, 'field-guide-light.pdf'), bytes);
  console.log(`Generated field-guide-light.pdf (${Math.round(bytes.length / 1024)} KB)`);
}

// ---------------------------------------------------------------------------
// 2. Valid EPUB 3 sample book with 5 literary chapters, cover, and TOC
// ---------------------------------------------------------------------------
async function createSampleEpub() {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  );

  const coverSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <rect width="600" height="900" fill="#233548"/>
  <rect x="34" y="34" width="532" height="832" fill="none" stroke="#E5D6BA" stroke-width="2" stroke-opacity="0.45"/>
  <rect x="46" y="46" width="508" height="808" fill="none" stroke="#E5D6BA" stroke-width="1" stroke-opacity="0.25"/>
  <text x="72" y="130" font-family="Helvetica, sans-serif" font-size="18" letter-spacing="4" fill="#D5B885">FOLIO EDITIONS</text>
  <text x="72" y="290" font-family="Georgia, serif" font-size="68" fill="#F7F5F0">Notes on</text>
  <text x="72" y="370" font-family="Georgia, serif" font-size="68" font-style="italic" fill="#EFE4CC">Slow Craft</text>
  <line x1="72" y1="420" x2="210" y2="420" stroke="#C96F4B" stroke-width="4"/>
  <text x="72" y="485" font-family="Georgia, serif" font-size="24" fill="#CFD8DF">Five essays on attention,</text>
  <text x="72" y="520" font-family="Georgia, serif" font-size="24" fill="#CFD8DF">paper, and enduring tools.</text>
  <text x="72" y="790" font-family="Helvetica, sans-serif" font-size="22" font-weight="bold" letter-spacing="3" fill="#F7F5F0">JULIAN MERCER</text>
</svg>`;

  const chapters = [
    {
      id: 'ch1',
      title: 'I. The Weight of Attention',
      html: `<h1><span class="num">Chapter I</span>The Weight of Attention</h1>
<p class="epigraph">“Attention is the rarest and purest form of generosity.” — Simone Weil</p>
<p>Every tool shapes the rhythm of the mind that holds it. A hammer invites force; a pencil invites hesitation and revision; a book invites staying in one chair long enough for a complex argument to unfold without interruption.</p>
<p>Modern screens evolved in an economy of urgency. They are built to announce, refresh, shimmer, and persuade. When we carry a long book onto that same glass slab, we ask it to survive inside a room full of ringing bells. Designing a private reader means building a quiet room inside the glass — a place where nothing knocks unless you reach for the handle.</p>
<blockquote>To read slowly is not to fall behind. It is to refuse to skim away the very sentences that would have changed your mind.</blockquote>
<p>Try opening the Appearance menu while reading this chapter. Adjust the font between Georgia, Literata, and Newsreader; shift from Light to Sepia or Warm night; change margins and line spacing. Notice how reflowable EPUB typography adapts without losing your passage.</p>
<p>In the margins of old printed volumes, you can still trace where a former owner paused twice, underlined a clause in soft graphite, and wrote a question mark beside an assertion. Those marks outlive the batteries and accounts of their century because they were made directly on the object.</p>`,
    },
    {
      id: 'ch2',
      title: 'II. Tools That Forget Nothing Private',
      html: `<h1><span class="num">Chapter II</span>Tools That Forget Nothing Private</h1>
<p>There is an extraordinary freedom in software that requires no account. You open the cover, choose comfortable lighting, and read. No profile tracks how fast you flicked past page thirty. No server indexes your highlighted confessions.</p>
<p>Local-first design restores an older, calmer covenant between maker and owner. Your files live where you put them — in your Files folder or personal drive. The reader borrows them into memory long enough to draw the page, remembers the exact CFI passage location using a local fingerprint, and asks explicit permission before saving a copy for offline flights.</p>
<blockquote>Privacy is not a checkbox buried in legal text; it is the absence of a reason to collect your thoughts in the first place.</blockquote>
<p>When external scripts inside EPUBs are disabled and remote resources are blocked by default, a book becomes what it was always meant to be: a sealed, trustworthy paper artifact rendered safely on glass.</p>`,
    },
    {
      id: 'ch3',
      title: 'III. Margin, Rhythm, and Memory',
      html: `<h1><span class="num">Chapter III</span>Margin, Rhythm, and Memory</h1>
<p>Typographers speak of the color of a page — not pigment, but the even grey texture formed by letters, word spacing, and line leading when you squint from a foot away. A dense wall of text exhausts the eye; generous leading at 1.8 gives each line an unmistakable runway.</p>
<p>Try highlighting a sentence in this chapter by selecting text. A quiet ink bar appears so you can tint the passage in amber, sage, sky, rose, or lavender, attach a personal note, copy it cleanly, or send that exact snippet to the optional local AI companion only after confirming the text preview.</p>
<p>Across months of reading, small notes begin conversing with one another. A line about architecture echoes a paragraph from history; a remark on light refracts an essay on memory. Open the Ideas graph inside Folio to see those threads emerge locally without a single byte leaving your device.</p>`,
    },
    {
      id: 'ch4',
      title: 'IV. Building for the Second Decade',
      html: `<h1><span class="num">Chapter IV</span>Building for the Second Decade</h1>
<p>Most digital products are designed for launch day screenshots. Yet the best tools are designed for year seven — when you have opened them four thousand evenings in a row, rotated the screen in a hundred trains, and trusted them with books you plan to reread at fifty.</p>
<p>Durability favors simplicity. Standard HTML, CSS, PDF, EPUB, plain text, and portable JSON backups mean your annotations are never trapped in a proprietary vault. Even if the app disappears tomorrow, every highlight and margin reflection opens cleanly in any text editor.</p>`,
    },
    {
      id: 'ch5',
      title: 'V. Returning to the Same Passage',
      html: `<h1><span class="num">Chapter V</span>Returning to the Same Passage</h1>
<p>When you close a physical book, a woven ribbon rests quietly between two pages. Opening it tomorrow requires zero searching and zero recalculation. Digital readers must match that exact physical honesty.</p>
<p>Whether you resize the font from 18px to 24px, rotate your iPad from portrait to landscape, or step into airplane mode on a train platform, the sentence you stopped on should greet you again effortlessly. Good software keeps its promise in the morning.</p>`,
    },
  ];

  const css = `body {
  font-family: Georgia, serif;
  line-height: 1.8;
  margin: 0;
  padding: 0;
}
h1 {
  font-size: 1.65em;
  line-height: 1.22;
  margin: 0.4em 0 0.8em;
  font-weight: 600;
}
h1 .num {
  display: block;
  font-family: -apple-system, sans-serif;
  font-size: 0.42em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.65;
  margin-bottom: 0.5em;
}
p {
  margin: 0 0 1.05em;
}
p.epigraph {
  font-style: italic;
  opacity: 0.78;
  margin-bottom: 1.5em;
}
blockquote {
  margin: 1.4em 0;
  padding: 0.2em 0 0.2em 1.1em;
  border-left: 2px solid currentColor;
  font-style: italic;
  opacity: 0.86;
}`;

  zip.file('OEBPS/style.css', css);
  zip.file('OEBPS/cover.svg', coverSvg);
  zip.file(
    'OEBPS/cover.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Cover</title><link rel="stylesheet" href="style.css"/></head>
<body style="text-align:center;margin:0;padding:0;">
<img src="cover.svg" alt="Notes on Slow Craft" style="max-width:100%;max-height:92vh;display:block;margin:0 auto;"/>
</body>
</html>`,
  );

  chapters.forEach((ch) => {
    zip.file(
      `OEBPS/${ch.id}.xhtml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head><title>${ch.title}</title><link rel="stylesheet" href="style.css"/></head>
<body>${ch.html}</body>
</html>`,
    );
  });

  const navItems = chapters
    .map((ch) => `<li><a href="${ch.id}.xhtml">${ch.title}</a></li>`)
    .join('\n      ');
  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><title>Contents</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Contents</h1>
    <ol>
      ${navItems}
    </ol>
  </nav>
</body>
</html>`,
  );

  const manifestItems = [
    `<item id="style" href="style.css" media-type="text/css"/>`,
    `<item id="cover-img" href="cover.svg" media-type="image/svg+xml" properties="cover-image"/>`,
    `<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    ...chapters.map(
      (ch) => `<item id="${ch.id}" href="${ch.id}.xhtml" media-type="application/xhtml+xml"/>`,
    ),
  ].join('\n    ');

  const spineItems = [
    `<itemref idref="cover"/>`,
    ...chapters.map((ch) => `<itemref idref="${ch.id}"/>`),
  ].join('\n    ');

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">urn:uuid:folio-sample-notes-slow-craft</dc:identifier>
    <dc:title>Notes on Slow Craft</dc:title>
    <dc:creator>Julian Mercer</dc:creator>
    <dc:language>en</dc:language>
    <dc:description>Five essays on attention, paper, privacy, and enduring reading tools.</dc:description>
    <meta property="dcterms:modified">2026-01-15T12:00:00Z</meta>
  </metadata>
  <manifest>
    ${manifestItems}
  </manifest>
  <spine>
    ${spineItems}
  </spine>
</package>`,
  );

  const bytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(path.join(OUT, 'notes-on-craft.epub'), bytes);
  console.log(`Generated notes-on-craft.epub (${Math.round(bytes.length / 1024)} KB)`);
}

// ---------------------------------------------------------------------------
// 3. Rich Plain Text Essay Collection
// ---------------------------------------------------------------------------
function createSampleTxt() {
  const txt = `Letters from a Quiet Study
By Elena Vance

I. On Lighting the Desk

Before opening a book in the evening, lower the overhead glare and leave one small lamp angled toward the wall. Direct brightness flattens paper; soft reflected light restores the grain of the page and gives tired eyes a gentle horizon.

The same principle governs reading on glass. Pure white luminance at midnight feels harsh not because of the words, but because the room around the words has fallen dark. Switch this reader to Warm night or Sepia when the afternoon fades, and notice how the shoulders relax within a single paragraph.

Every book asks a small favor: set the pace down by half.


II. Why Plain Text Endures

Of all the formats invented for human writing, plain text may outlast the rest. No proprietary renderer holds it hostage; no hidden script runs behind the margins; no external tracking image calls home when you open a chapter.

When Folio displays a TXT file, every character is rendered safely as plain text with preserved paragraph breaks and full access to the same typographic controls built for reflowable EPUB chapters. Try Georgia at 20px with a line height of 1.8 — generous leading turns humble plain text into a calm, bookish edition.

Return tomorrow and your exact character offset brings you right back to this line.


III. Marginalia as a Second Brain

Never trust memory to hold onto the sharpest sentences you meet. Select a line that resonates, mark it in soft amber or sage, and write one honest sentence explaining why it stopped you. Years later, reading your own marginalia feels like finding postcards sent from an earlier version of yourself.

Export a JSON backup whenever you want to archive your notes alongside your personal files. Knowledge belongs to the person who spent the evening thinking it through.


IV. The Discipline of One Chapter

It is tempting to hoard fifty PDFs and bounce across seven tabs in search of novelty. Far better to choose one modest volume, silence the alerts, and finish two unbroken chapters before morning. Depth compounds quietly while distraction leaves no residue behind.

Rest the book beside the lamp. Tomorrow's passage will be waiting exactly where you left it.
`;
  fs.writeFileSync(path.join(OUT, 'letters-from-a-study.txt'), txt, 'utf8');
  console.log(`Generated letters-from-a-study.txt (${Math.round(Buffer.byteLength(txt) / 1024)} KB)`);
}

await createSamplePdf();
await createSampleEpub();
createSampleTxt();
