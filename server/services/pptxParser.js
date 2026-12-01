import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Single canonical upload root matching server/index.js & uploadRoutes.js
// Prevents nested /uploads/decks/<id>/decks/<id>/ paths when LibreOffice converts PPTX -> PDF -> PNG!
const UPLOAD_ROOT_DIR = process.env.UPLOAD_DIR || path.resolve(__dirname, '../uploads');
const DECKS_ROOT_DIR = path.join(UPLOAD_ROOT_DIR, 'decks');

function findExecutable(candidates) {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  for (const bin of candidates) {
    try {
      const out = execFileSync(cmd, [bin], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 })
        .toString('utf8')
        .trim()
        .split(/\r?\n/)[0]
        ?.trim();
      if (out) return out;
    } catch {
      // candidate not found on PATH
    }
  }
  return null;
}

let cachedTools = null;
export function getSlideConverterTools() {
  if (cachedTools) return cachedTools;
  const soffice = findExecutable(['soffice', 'libreoffice']);
  const pdftoppm = findExecutable(['pdftoppm']);
  const pdfinfo = findExecutable(['pdfinfo']);
  const unzip = findExecutable(['unzip']);
  cachedTools = { soffice, pdftoppm, pdfinfo, unzip };
  return cachedTools;
}

function sortPageImages(files) {
  return files
    .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
    .sort((a, b) => {
      const na = parseInt((a.match(/(\d+)(?=\.[^.]+$)/) || [])[1] || '0', 10);
      const nb = parseInt((b.match(/(\d+)(?=\.[^.]+$)/) || [])[1] || '0', 10);
      if (na !== nb) return na - nb;
      return a.localeCompare(b);
    });
}

function estimatePdfPageCount(pdfPath) {
  const { pdfinfo } = getSlideConverterTools();
  if (pdfinfo) {
    try {
      const out = execFileSync(pdfinfo, [pdfPath], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 8000 }).toString('utf8');
      const m = out.match(/Pages:\s*(\d+)/i);
      if (m) return Math.max(1, Math.min(200, parseInt(m[1], 10)));
    } catch {
      // fallback to regex scan below
    }
  }
  try {
    const buf = fs.readFileSync(pdfPath);
    const latin = buf.toString('latin1');
    const matches = latin.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches && matches.length > 0) {
      return Math.max(1, Math.min(200, matches.length));
    }
  } catch {
    // ignore
  }
  return 1;
}

/**
 * Render every page of a PDF file into high-resolution PNG slide images using Poppler `pdftoppm`.
 * Preserves 100% of original design, fonts, diagrams, charts, and equations across all devices.
 */
export function renderPdfToSlides(pdfFilePath, deckId, publicUrlFallback = '') {
  const decksBaseDir = DECKS_ROOT_DIR;
  if (!fs.existsSync(decksBaseDir)) fs.mkdirSync(decksBaseDir, { recursive: true });

  const deckDir = path.join(decksBaseDir, deckId);
  if (!fs.existsSync(deckDir)) fs.mkdirSync(deckDir, { recursive: true });

  // Return already-rendered images immediately if cached on disk
  const existingRendered = sortPageImages(fs.readdirSync(deckDir));
  if (existingRendered.length > 0) {
    return {
      success: true,
      deckId,
      deckType: 'rendered-images',
      exactDesign: true,
      totalSlides: existingRendered.length,
      slides: existingRendered.map((imgName, idx) => ({
        slideIndex: idx + 1,
        type: 'image',
        url: `/uploads/decks/${deckId}/${imgName}`,
        title: `Slide ${idx + 1}`
      }))
    };
  }

  const { pdftoppm } = getSlideConverterTools();
  if (pdftoppm) {
    try {
      const outPrefix = path.join(deckDir, 'slide');
      // 150 DPI PNG gives crisp text & math clarity while keeping file sizes fast for UK <-> Nigeria sync
      execFileSync(pdftoppm, ['-png', '-r', '150', '-l', '120', pdfFilePath, outPrefix], {
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 90000
      });

      const rendered = sortPageImages(fs.readdirSync(deckDir));
      if (rendered.length > 0) {
        return {
          success: true,
          deckId,
          deckType: 'rendered-images',
          exactDesign: true,
          totalSlides: rendered.length,
          slides: rendered.map((imgName, idx) => ({
            slideIndex: idx + 1,
            type: 'image',
            url: `/uploads/decks/${deckId}/${imgName}`,
            title: `Slide ${idx + 1}`
          }))
        };
      }
    } catch (err) {
      console.warn('[SlideConverter] pdftoppm conversion warning:', err.message);
    }
  }

  // Fallback: native PDF slides with accurate page count
  const totalPages = estimatePdfPageCount(pdfFilePath);
  return {
    success: true,
    deckId,
    deckType: 'pdf',
    exactDesign: true,
    totalSlides: totalPages,
    slides: Array.from({ length: totalPages }, (_, i) => ({
      slideIndex: i + 1,
      type: 'pdf',
      url: `${publicUrlFallback}#page=${i + 1}&view=FitH&toolbar=0&navpanes=0`,
      rawUrl: publicUrlFallback,
      title: `Page ${i + 1}`
    }))
  };
}

/**
 * Convert a PowerPoint (.pptx / .ppt) into pixel-exact slide images using LibreOffice + Poppler.
 * Falls back cleanly to cross-platform ZIP XML extraction + Office Online Viewer metadata if LibreOffice is absent.
 */
export function renderPptxToExactSlides(pptxFilePath, deckId, publicUrlFallback = '') {
  const decksBaseDir = DECKS_ROOT_DIR;
  if (!fs.existsSync(decksBaseDir)) fs.mkdirSync(decksBaseDir, { recursive: true });

  const deckDir = path.join(decksBaseDir, deckId);
  if (!fs.existsSync(deckDir)) fs.mkdirSync(deckDir, { recursive: true });

  // Return already-rendered PNG slides if cached
  const existingRendered = sortPageImages(fs.readdirSync(deckDir));
  if (existingRendered.length > 0) {
    return {
      success: true,
      deckId,
      deckType: 'rendered-images',
      exactDesign: true,
      totalSlides: existingRendered.length,
      slides: existingRendered.map((imgName, idx) => ({
        slideIndex: idx + 1,
        type: 'image',
        url: `/uploads/decks/${deckId}/${imgName}`,
        title: `Slide ${idx + 1}`
      }))
    };
  }

  const { soffice } = getSlideConverterTools();
  if (soffice) {
    const tmpProfileDir = path.join(os.tmpdir(), `lo-profile-${deckId}-${Date.now()}`);
    try {
      fs.mkdirSync(tmpProfileDir, { recursive: true });
      const profileUri = `file://${tmpProfileDir.replace(/\\/g, '/')}`;

      execFileSync(
        soffice,
        [
          '--headless',
          '--norestore',
          '--nolockcheck',
          '--nodefault',
          `-env:UserInstallation=${profileUri}`,
          '--convert-to',
          'pdf',
          '--outdir',
          deckDir,
          pptxFilePath
        ],
        {
          env: {
            ...process.env,
            HOME: tmpProfileDir,
            SAL_USE_VCLPLUGIN: 'svp'
          },
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 110000
        }
      );

      // Locate generated PDF inside deckDir
      const generatedPdf = fs
        .readdirSync(deckDir)
        .find((f) => f.toLowerCase().endsWith('.pdf'));

      if (generatedPdf) {
        const convertedPdfPath = path.join(deckDir, generatedPdf);
        const convertedPdfPublicUrl = `/uploads/decks/${deckId}/${generatedPdf}`;
        const rendered = renderPdfToSlides(convertedPdfPath, deckId, convertedPdfPublicUrl);
        if (rendered && rendered.slides && rendered.slides.length > 0) {
          return rendered;
        }
      }
    } catch (loErr) {
      console.warn('[SlideConverter] LibreOffice headless conversion warning:', loErr.message);
    } finally {
      try {
        fs.rmSync(tmpProfileDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup errors
      }
    }
  }

  // Fallback: cross-platform ZIP extraction (unzip on Linux/macOS, PowerShell on Windows — NEVER GNU tar!)
  const parsed = parsePptxStructuredFallback(pptxFilePath, deckId, publicUrlFallback);
  if (parsed && parsed.slides && parsed.slides.length > 0) {
    return parsed;
  }

  // Final guaranteed fallback: Office Online Viewer embed (exact PowerPoint design via public HTTPS URL)
  if (publicUrlFallback) {
    return {
      success: true,
      deckId,
      deckType: 'office-embed',
      exactDesign: true,
      totalSlides: 1,
      slides: [
        {
          slideIndex: 1,
          type: 'office-embed',
          url: publicUrlFallback,
          title: 'PowerPoint Presentation'
        }
      ]
    };
  }

  return null;
}

// Keep legacy export name working seamlessly everywhere
export function parsePptx(pptxFilePath, deckId, publicUrlFallback = '') {
  return renderPptxToExactSlides(pptxFilePath, deckId, publicUrlFallback);
}

// ---------------------------------------------------------------------------
// Cross-platform ZIP + Structured XML Fallback (when LibreOffice is absent)
// ---------------------------------------------------------------------------
function getLuminance(hex) {
  if (!hex) return 0.9;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.9;
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function decodeXml(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function extractZipCrossPlatform(zipPath, destDir) {
  const { unzip } = getSlideConverterTools();
  if (unzip) {
    execFileSync(unzip, ['-oq', zipPath, '-d', destDir], { stdio: 'pipe', timeout: 30000 });
    return true;
  }
  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`],
      { stdio: 'pipe', timeout: 30000 }
    );
    return true;
  }
  // Last-resort python3 zipfile if available on Linux
  const py = findExecutable(['python3', 'python']);
  if (py) {
    execFileSync(py, ['-m', 'zipfile', '-e', zipPath, destDir], { stdio: 'pipe', timeout: 30000 });
    return true;
  }
  return false;
}

function parsePptxStructuredFallback(pptxFilePath, deckId, publicUrlFallback = '') {
  try {
    const decksBaseDir = DECKS_ROOT_DIR;
    const deckDir = path.join(decksBaseDir, deckId, 'xml');
    if (!fs.existsSync(deckDir)) {
      fs.mkdirSync(deckDir, { recursive: true });
      if (!extractZipCrossPlatform(pptxFilePath, deckDir)) {
        return null;
      }
    }

    const presRelsPath = path.join(deckDir, 'ppt', '_rels', 'presentation.xml.rels');
    const presXmlPath = path.join(deckDir, 'ppt', 'presentation.xml');
    if (!fs.existsSync(presRelsPath) || !fs.existsSync(presXmlPath)) {
      return null;
    }

    const presRelsContent = fs.readFileSync(presRelsPath, 'utf8');
    const presXmlContent = fs.readFileSync(presXmlPath, 'utf8');

    let themeLt1 = '#FFFFFF';
    let themeDk1 = '#15201A';
    let themeAccent1 = '#050167';
    let themeAccent2 = '#10B981';
    const themePath = path.join(deckDir, 'ppt', 'theme', 'theme1.xml');
    if (fs.existsSync(themePath)) {
      const themeXml = fs.readFileSync(themePath, 'utf8');
      const ltMatch = /<a:lt1>[\s\S]*?<a:srgbClr val="([A-Fa-f0-9]{6})"/i.exec(themeXml);
      if (ltMatch) themeLt1 = `#${ltMatch[1].toUpperCase()}`;
      const dkMatch = /<a:dk1>[\s\S]*?<a:srgbClr val="([A-Fa-f0-9]{6})"/i.exec(themeXml);
      if (dkMatch) themeDk1 = `#${dkMatch[1].toUpperCase()}`;
      const acc1Match = /<a:accent1>[\s\S]*?<a:srgbClr val="([A-Fa-f0-9]{6})"/i.exec(themeXml);
      if (acc1Match) themeAccent1 = `#${acc1Match[1].toUpperCase()}`;
      const acc2Match = /<a:accent2>[\s\S]*?<a:srgbClr val="([A-Fa-f0-9]{6})"/i.exec(themeXml);
      if (acc2Match) themeAccent2 = `#${acc2Match[1].toUpperCase()}`;
    }

    const relRegex = /<Relationship[^>]+Id="([^"]+)"[^>]+Type="[^"]*\/slide"[^>]+Target="([^"]+)"/gi;
    const relMap = {};
    let relMatch;
    while ((relMatch = relRegex.exec(presRelsContent)) !== null) {
      relMap[relMatch[1]] = relMatch[2].replace(/^\/?/, '');
    }

    const sldIdRegex = /<p:sldId[^>]+r:id="([^"]+)"/gi;
    const orderedSlideRelIds = [];
    let sldMatch;
    while ((sldMatch = sldIdRegex.exec(presXmlContent)) !== null) {
      orderedSlideRelIds.push(sldMatch[1]);
    }

    const slideFiles = (orderedSlideRelIds.length > 0 ? orderedSlideRelIds : Object.keys(relMap))
      .map((rid) => relMap[rid])
      .filter(Boolean);

    const slides = [];
    slideFiles.forEach((slideRelPath, index) => {
      const slideIndex = index + 1;
      const slideXmlPath = path.join(deckDir, 'ppt', slideRelPath);
      if (!fs.existsSync(slideXmlPath)) return;

      const slideXml = fs.readFileSync(slideXmlPath, 'utf8');
      const slideBaseName = path.basename(slideRelPath);
      const slideRelsPath = path.join(deckDir, 'ppt', 'slides', '_rels', `${slideBaseName}.rels`);
      const imageMap = {};
      if (fs.existsSync(slideRelsPath)) {
        const slideRelsXml = fs.readFileSync(slideRelsPath, 'utf8');
        const imgRelRegex = /<Relationship[^>]+Id="([^"]+)"[^>]+Type="[^"]*\/image"[^>]+Target="([^"]+)"/gi;
        let imgMatch;
        while ((imgMatch = imgRelRegex.exec(slideRelsXml)) !== null) {
          const imgFilename = path.basename(imgMatch[2].replace(/^(\.\.\/)+/, ''));
          imageMap[imgMatch[1]] = `/uploads/decks/${deckId}/xml/ppt/media/${imgFilename}`;
        }
      }

      const slideImages = [];
      const picRegex = /<p:pic>([\s\S]*?)<\/p:pic>/gi;
      let picMatch;
      while ((picMatch = picRegex.exec(slideXml)) !== null) {
        const blipMatch = /<a:blip[^>]+r:embed="([^"]+)"/i.exec(picMatch[1]);
        if (blipMatch && imageMap[blipMatch[1]]) slideImages.push(imageMap[blipMatch[1]]);
      }

      let bgColor = null;
      const bgMatch = /<p:bg>[\s\S]*?<a:srgbClr val="([A-Fa-f0-9]{6})"/i.exec(slideXml);
      if (bgMatch) bgColor = `#${bgMatch[1].toUpperCase()}`;
      if (!bgColor) bgColor = index === 0 ? themeDk1 : themeLt1;

      const isDark = getLuminance(bgColor) < 0.5;
      const allTextLines = [];
      const pRegex = /<a:p>([\s\S]*?)<\/a:p>/gi;
      let pMatch;
      while ((pMatch = pRegex.exec(slideXml)) !== null) {
        const runs = [];
        const tRegex = /<a:t>([^<]+)<\/a:t>/gi;
        let tMatch;
        while ((tMatch = tRegex.exec(pMatch[1])) !== null) {
          runs.push(decodeXml(tMatch[1]));
        }
        const combined = runs.join('').trim();
        if (combined) allTextLines.push(combined);
      }

      slides.push({
        slideIndex,
        title: allTextLines[0] || `Slide ${slideIndex}`,
        subtitle: allTextLines[1] || '',
        category: `Slide ${slideIndex}`,
        bgColor,
        isDark,
        textColor: isDark ? '#FFFFFF' : '#15201A',
        accentColor: themeAccent1,
        secondaryAccent: themeAccent2,
        contentBlocks: allTextLines.slice(2).map((line) => ({ header: '', body: line })),
        rawLines: allTextLines,
        images: slideImages,
        officeEmbedUrl: publicUrlFallback || null
      });
    });

    return {
      success: true,
      deckId,
      deckType: 'pptx',
      exactDesign: false,
      totalSlides: slides.length,
      slides
    };
  } catch (err) {
    console.warn('[SlideConverter] Structured PPTX fallback warning:', err.message);
    return null;
  }
}
