import DOMPurify from 'dompurify';

const FORBIDDEN_TAGS = new Set([
  'script',
  'object',
  'embed',
  'applet',
  'iframe',
  'frame',
  'frameset',
  'base',
  'noscript',
  'form',
  'input',
  'textarea',
  'button',
  'select',
]);

/**
 * Strips scripts, inline event handlers, javascript: URLs, and blocks external
 * book resources (http/https images, stylesheets, iframes, embeds, fonts) by default.
 * Uses pure XML-safe DOM node mutations so EPUB XHTML serialization never breaks on HTML5 void tags.
 */
export function sanitizeEpubDocument(doc: Document): { blockedExternalCount: number } {
  let blockedExternalCount = 0;

  // 1. Remove dangerous executable/embedded elements directly from XML/HTML DOM
  const allNodes = Array.from(doc.getElementsByTagName('*'));
  for (const el of allNodes) {
    const tag = el.localName?.toLowerCase() ?? el.tagName.toLowerCase();
    if (FORBIDDEN_TAGS.has(tag)) {
      el.remove();
      continue;
    }

    // 2. Strip inline event handlers, javascript: URLs, and external network sources
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim();

      if (name.startsWith('on') || name === 'srcdoc') {
        el.removeAttribute(attr.name);
      } else if (
        (name === 'href' || name === 'src' || name === 'xlink:href' || name === 'poster') &&
        /^javascript:|^vbscript:/i.test(val)
      ) {
        el.removeAttribute(attr.name);
      } else if (
        (name === 'src' || name === 'poster' || name === 'srcset') &&
        /^(https?:)?\/\//i.test(val)
      ) {
        el.removeAttribute(attr.name);
        blockedExternalCount++;
        if (tag === 'img') {
          el.setAttribute('data-folio-blocked', 'true');
          const prevAlt = el.getAttribute('alt') ?? '';
          el.setAttribute('alt', `[External image blocked for privacy] ${prevAlt}`.trim());
        }
      } else if (tag === 'link' && name === 'href' && /^(https?:)?\/\//i.test(val)) {
        el.remove();
        blockedExternalCount++;
      } else if (name === 'style' && /url\(\s*['"]?(https?:)?\/\//i.test(val)) {
        const cleanedStyle = val.replace(/url\(\s*['"]?(https?:)?\/\/[^)]+\)/gi, () => {
          blockedExternalCount++;
          return 'none';
        });
        el.setAttribute(attr.name, cleanedStyle);
      }
    }
  }

  // 3. Neutralize CSS @import url(http...) or background: url(http...) inside <style> tags
  doc.querySelectorAll('style').forEach((styleEl) => {
    const css = styleEl.textContent ?? '';
    let changed = false;
    const cleaned = css
      .replace(/@import\s+[^;]*https?:\/\/[^;]*;/gi, () => {
        blockedExternalCount++;
        changed = true;
        return '/* external @import blocked */';
      })
      .replace(/url\(\s*['"]?(https?:)?\/\/[^)]+\)/gi, () => {
        blockedExternalCount++;
        changed = true;
        return 'none';
      });
    if (changed) {
      styleEl.textContent = cleaned;
    }
  });

  // 4. Verify no disallowed markup slipped in via DOMPurify check when running on HTML doc
  const isXmlDoc =
    doc.contentType === 'application/xhtml+xml' || doc.contentType === 'application/xml';
  if (!isXmlDoc && doc.body) {
    const fragment = DOMPurify.sanitize(doc.body.innerHTML, {
      RETURN_DOM_FRAGMENT: true,
      FORBID_TAGS: Array.from(FORBIDDEN_TAGS),
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'srcdoc'],
      ALLOW_UNKNOWN_PROTOCOLS: false,
    });
    if (fragment) doc.body.replaceChildren(fragment);
  }

  return { blockedExternalCount };
}

/**
 * Generates an inline style map injected into every EPUB chapter iframe
 * so themes and typography (e.g. Georgia 20px / 1.8) render harmoniously inside the book.
 */
export function buildEpubThemeCss(options: {
  bg: string;
  text: string;
  accent: string;
  fontCss: string;
  fontSize: number;
  lineHeight: number;
  marginX: number;
  isFixedLayout?: boolean;
}): Record<string, Record<string, string>> {
  if (options.isFixedLayout) {
    return {
      html: {
        background: `${options.bg} !important`,
      },
      body: {
        background: `${options.bg} !important`,
      },
    };
  }

  return {
    html: {
      background: `${options.bg} !important`,
      color: `${options.text} !important`,
      'font-size': `${options.fontSize}px !important`,
      'line-height': `${options.lineHeight} !important`,
    },
    body: {
      background: `${options.bg} !important`,
      color: `${options.text} !important`,
      'font-family': `${options.fontCss} !important`,
      'font-size': `${options.fontSize}px !important`,
      'line-height': `${options.lineHeight} !important`,
      'padding-left': `${options.marginX}px !important`,
      'padding-right': `${options.marginX}px !important`,
      'padding-top': '24px !important',
      'padding-bottom': '64px !important',
      'max-width': '74ch !important',
      'margin-left': 'auto !important',
      'margin-right': 'auto !important',
      'word-wrap': 'break-word !important',
      'overflow-wrap': 'break-word !important',
    },
    'p, li, div, blockquote, dd, dt': {
      color: `${options.text} !important`,
      'font-family': `${options.fontCss} !important`,
      'line-height': `${options.lineHeight} !important`,
    },
    'h1, h2, h3, h4, h5, h6': {
      color: `${options.text} !important`,
      'line-height': '1.24 !important',
      'letter-spacing': '-0.015em !important',
    },
    a: {
      color: `${options.accent} !important`,
      'text-decoration-thickness': '1px !important',
      'text-underline-offset': '3px !important',
    },
    img: {
      'max-width': '100% !important',
      height: 'auto !important',
    },
    'img[data-folio-blocked="true"]': {
      display: 'inline-block !important',
      padding: '8px 12px !important',
      border: `1px dashed ${options.text} !important`,
      opacity: '0.6 !important',
      'font-size': '13px !important',
    },
    '::selection': {
      background: 'rgba(21, 91, 81, 0.25) !important',
    },
  };
}
