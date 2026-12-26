/* grader.js — client-side grader for the LibreOffice lab files.
 *
 * No dependencies, no server: the student drops their finished .odt
 * (Writer) or .ods (Calc) into the lab page, the file is read locally,
 * unzipped in the browser (ZIP central directory + DecompressionStream)
 * and the ODF XML is checked against the colocviu criteria.
 *
 * Exposes window.Grader = { grade(file, kind, lang), renderResults(container, result, lang) }
 *   kind: 'writer' | 'calc'; lang: 'ro' | 'en' (default 'ro').
 *   grade() returns a Promise resolving to { score, max: 100, checks: [...], error?: string }.
 *   Each check is { id, name, points, max, passed, detail }.
 */
(function () {
  'use strict';

  var STR = {
    ro: {
      errNoZip: 'Fișierul nu este o arhivă ZIP validă. Un document .odt/.ods este o arhivă ZIP — verifică dacă fișierul este întreg și are extensia corectă.',
      errTruncated: 'Fișierul este trunchiat sau deteriorat (arhiva ZIP nu poate fi citită până la capăt).',
      errNoDecompress: 'Browserul nu suportă decompresia ZIP.',
      errNoContent: 'Arhiva nu conține content.xml — nu pare un document LibreOffice valid.',
      errBadXml: 'XML invalid în ',
      errRead: 'Fișierul nu poate fi citit.',
      errTooBig: 'Fișierul este prea mare (limita este de 10 MB).',
      errBomb: 'Fișierul conține date comprimate mult prea mari și nu poate fi verificat în siguranță.',
      errWrongExt: 'Se așteaptă un fișier ',
      errKind: 'Tip de laborator necunoscut.',
      errZip64: 'Arhivele ZIP64 nu sunt suportate.',
      score: 'Scor',
      verdictPerfect: 'Perfect — toate criteriile sunt îndeplinite.',
      verdictGood: 'Bun — mai verifică criteriile rămase mai jos.',
      verdictLow: 'Mai e de lucru — vezi criteriile de mai jos și revino cu fișierul corectat.',
      criterion: 'Criteriu',
      points: 'Puncte',
      details: 'Detalii',
      passed: 'Îndeplinit',
      failed: 'Lipsește',
      checks: {
        'headings-real': 'Titluri reale (Heading 1 și Heading 2)',
        'toc': 'Cuprins (TOC)',
        'header': 'Antet',
        'footer': 'Subsol',
        'page-number': 'Număr de pagină',
        'image': 'Imagine',
        'table': 'Tabel',
        'formulas': 'Formule (cel puțin 3)',
        'abs-ref': 'Referință absolută ($)',
        'sum': 'Funcția SUM',
        'average': 'Funcția AVERAGE',
        'if': 'Funcția IF',
        'vlookup': 'Funcția VLOOKUP',
        'chart': 'Diagramă',
        'sort-filter-conditional': 'Sortare / filtrare / formatare condiționată'
      }
    },
    en: {
      errNoZip: 'The file is not a valid ZIP archive. An .odt/.ods document is a ZIP archive — check that the file is complete and has the right extension.',
      errTruncated: 'The file is truncated or damaged (the ZIP archive cannot be read to the end).',
      errNoDecompress: 'Your browser doesn\'t support ZIP decompression.',
      errNoContent: 'The archive has no content.xml — it does not look like a valid LibreOffice document.',
      errBadXml: 'Invalid XML in ',
      errRead: 'The file cannot be read.',
      errTooBig: 'The file is too large (the limit is 10 MB).',
      errBomb: 'The file contains far too much compressed data and cannot be checked safely.',
      errWrongExt: 'Expected a ',
      errKind: 'Unknown lab type.',
      errZip64: 'ZIP64 archives are not supported.',
      score: 'Score',
      verdictPerfect: 'Perfect — all criteria are met.',
      verdictGood: 'Good — check the remaining criteria below.',
      verdictLow: 'More work needed — see the criteria below, then come back with the fixed file.',
      criterion: 'Criterion',
      points: 'Points',
      details: 'Details',
      passed: 'Met',
      failed: 'Missing',
      checks: {
        'headings-real': 'Real headings (Heading 1 and Heading 2)',
        'toc': 'Table of contents (TOC)',
        'header': 'Header',
        'footer': 'Footer',
        'page-number': 'Page number',
        'image': 'Image',
        'table': 'Table',
        'formulas': 'Formulas (at least 3)',
        'abs-ref': 'Absolute reference ($)',
        'sum': 'SUM function',
        'average': 'AVERAGE function',
        'if': 'IF function',
        'vlookup': 'VLOOKUP function',
        'chart': 'Chart',
        'sort-filter-conditional': 'Sort / filter / conditional formatting'
      }
    }
  };

  function langOf(lang) { return (lang === 'en') ? 'en' : 'ro'; }
  function t(lang, key) { return STR[langOf(lang)][key]; }
  function checkName(lang, id) { return STR[langOf(lang)].checks[id] || id; }

  /* Limite anti-zip-bomb: un .odt/.ods real de colocviu are câțiva KB (cu
     imagini, sub 1 MB); orice peste aceste plafoane e refuzat curat, fără
     să blocheze fila. */
  var MAX_FILE_BYTES = 10 * 1024 * 1024;   // fișierul urcat, total
  var MAX_ENTRIES = 1000;                  // intrări în arhiva ZIP
  var MAX_XML_ENTRIES = 100;               // fișiere .xml despachetate
  var MAX_ENTRY_BYTES = 10 * 1024 * 1024;  // un singur fișier despachetat
  var MAX_TOTAL_BYTES = 20 * 1024 * 1024;  // toate fișierele .xml la un loc

  /* ---------------- ZIP reading (central directory) ---------------- */

  function u16(view, off) { return view.getUint16(off, true); }
  function u32(view, off) { return view.getUint32(off, true); }

  // Error codes thrown by the ZIP layer; grade() maps them to human text.
  function zipErr(code) { var e = new Error(code); e.code = code; return e; }

  // Find the End Of Central Directory record by scanning backwards.
  function findEocd(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 22) throw zipErr('ERR_NO_ZIP');
    var start = Math.max(0, bytes.length - 22 - 65535);
    for (var i = bytes.length - 22; i >= start; i--) {
      if (view.getUint32(i, true) === 0x06054b50) return i;
    }
    throw zipErr('ERR_NO_ZIP');
  }

  // Parse the central directory. Returns [{ name, method, compSize, offset }].
  function parseCentralDirectory(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var eocd = findEocd(bytes);
    var total = u16(view, eocd + 10);
    var cdSize = u32(view, eocd + 12);
    var cdOffset = u32(view, eocd + 16);
    if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
      throw zipErr('ERR_ZIP64');
    }
    if (total > MAX_ENTRIES) throw zipErr('ERR_BOMB');
    if (cdOffset > bytes.length || cdOffset + cdSize > bytes.length) {
      throw zipErr('ERR_TRUNCATED');
    }
    var entries = [];
    var p = cdOffset;
    var end = cdOffset + cdSize;
    var guard = 0;
    while (p + 46 <= end && guard < MAX_ENTRIES) {
      guard++;
      if (view.getUint32(p, true) !== 0x02014b50) throw zipErr('ERR_TRUNCATED');
      var method = u16(view, p + 10);
      var compSize = u32(view, p + 20);
      var nameLen = u16(view, p + 28);
      var extraLen = u16(view, p + 30);
      var commentLen = u16(view, p + 32);
      var offset = u32(view, p + 42);
      if (p + 46 + nameLen + extraLen + commentLen > end) throw zipErr('ERR_TRUNCATED');
      var name = new TextDecoder('utf-8').decode(
        bytes.subarray(p + 46, p + 46 + nameLen));
      entries.push({ name: name, method: method, compSize: compSize, offset: offset });
      p += 46 + nameLen + extraLen + commentLen;
    }
    if (total && entries.length < total) throw zipErr('ERR_TRUNCATED');
    return entries;
  }

  // Extract one entry's raw (compressed) bytes via its local file header.
  function rawEntryBytes(bytes, entry) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var off = entry.offset;
    if (off + 30 > bytes.length) throw zipErr('ERR_TRUNCATED');
    if (view.getUint32(off, true) !== 0x04034b50) throw zipErr('ERR_TRUNCATED');
    var nameLen = u16(view, off + 26);
    var extraLen = u16(view, off + 28);
    var dataStart = off + 30 + nameLen + extraLen;
    if (dataStart + entry.compSize > bytes.length) throw zipErr('ERR_TRUNCATED');
    return bytes.subarray(dataStart, dataStart + entry.compSize);
  }

  /* Decompresie cu plafon: citește pe bucăți și oprește + aruncă intrarea
     de îndată ce totalul despachetat trece de cap (altfel un zip-bomb
     umple memoria înainte să se observe ceva). */
  function inflateRaw(raw, cap) {
    if (typeof DecompressionStream === 'undefined') {
      throw zipErr('ERR_NO_DECOMPRESS');
    }
    var stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    var reader = stream.getReader();
    var chunks = [], total = 0;
    function pump() {
      return reader.read().then(function (r) {
        if (r.done) {
          var out = new Uint8Array(total), off = 0;
          chunks.forEach(function (c) { out.set(c, off); off += c.length; });
          return out;
        }
        total += r.value.length;
        if (total > cap) { try { reader.cancel(); } catch (e) {} throw zipErr('ERR_BOMB'); }
        chunks.push(r.value);
        return pump();
      });
    }
    return pump();
  }

  // Unzip: returns { entries: [names], texts: Map name -> decoded XML text }.
  // Only .xml entries are decompressed/decoded (the checks only need XML);
  // every entry name is still listed. Binary parts (images) are not read.
  function unzip(bytes) {
    var entries = parseCentralDirectory(bytes);
    var names = entries.map(function (e) { return e.name; });
    var texts = new Map();
    var xmlCount = 0, totalOut = 0;
    var chain = Promise.resolve();
    entries.forEach(function (entry) {
      if (!/\.xml$/i.test(entry.name)) return;
      xmlCount++;
      if (xmlCount > MAX_XML_ENTRIES) throw zipErr('ERR_BOMB');
      chain = chain.then(function () {
        var raw = rawEntryBytes(bytes, entry);
        var dataP;
        if (entry.method === 0) {
          if (raw.length > MAX_ENTRY_BYTES) throw zipErr('ERR_BOMB');
          dataP = Promise.resolve(raw);
        } else if (entry.method === 8) {
          dataP = inflateRaw(raw, Math.min(MAX_ENTRY_BYTES, MAX_TOTAL_BYTES - totalOut));
        } else {
          // Unknown compression method: skip the entry, do not crash.
          return;
        }
        return dataP.then(function (data) {
          totalOut += data.length;
          if (totalOut > MAX_TOTAL_BYTES) throw zipErr('ERR_BOMB');
          texts.set(entry.name, new TextDecoder('utf-8').decode(data));
        });
      });
    });
    return chain.then(function () { return { entries: names, texts: texts }; });
  }

  /* ---------------- XML helpers ---------------- */

  function parseXml(text, label, lang) {
    var doc = new DOMParser().parseFromString(text, 'text/xml');
    var errs = doc.getElementsByTagName('parsererror');
    if ((errs && errs.length) ||
        (doc.documentElement && doc.documentElement.tagName === 'parsererror')) {
      throw new Error(t(lang, 'errBadXml') + label);
    }
    return doc;
  }

  function countTag(doc, tag) {
    if (!doc) return 0;
    var list = doc.getElementsByTagName(tag);
    return list ? list.length : 0;
  }

  function hasTag(doc, tag) { return countTag(doc, tag) > 0; }

  /* ---------------- Writer checks ---------------- */

  // Map style name -> parent style name, from every style:style in the docs.
  function collectStyles(docs) {
    var map = {};
    docs.forEach(function (doc) {
      if (!doc) return;
      var styles = doc.getElementsByTagName('style:style');
      for (var i = 0; i < styles.length; i++) {
        var name = styles[i].getAttribute('style:name');
        if (!name) continue;
        map[name] = styles[i].getAttribute('style:parent-style-name');
      }
    });
    return map;
  }

  // The heading level of style `name`: walk its parent chain and return the
  // level of the FIRST heading style found (nearest ancestor wins). This
  // matters because in real LibreOffice files Heading 2 inherits from
  // Heading 1, so a walk that only asks "is Heading 1 an ancestor?" would
  // wrongly count every Heading 2 paragraph as Heading 1 too.
  // Returns 1, 2, or 0 (not a heading style).
  function headingLevel(map, name) {
    var seen = {};
    var cur = name;
    while (cur && !seen[cur]) {
      seen[cur] = true;
      if (cur === 'Heading 1' || cur === 'Heading_20_1') return 1;
      if (cur === 'Heading 2' || cur === 'Heading_20_2') return 2;
      cur = map[cur] || null;
    }
    return 0;
  }

  function writerChecks(contentDoc, stylesDoc, contentText, stylesText, lang) {
    var map = collectStyles([contentDoc, stylesDoc]);
    var h1 = 0, h2 = 0;
    ['text:p', 'text:h'].forEach(function (tag) {
      var paras = contentDoc.getElementsByTagName(tag);
      for (var i = 0; i < paras.length; i++) {
        var styleName = paras[i].getAttribute('text:style-name');
        if (styleName) {
          var level = headingLevel(map, styleName);
          if (level === 1) { h1++; continue; }
          if (level === 2) { h2++; continue; }
        }
        // A text:h element with an outline level is a real heading even
        // when its style name cannot be resolved.
        if (tag === 'text:h') {
          var level = paras[i].getAttribute('text:outline-level');
          if (level === '1') h1++;
          else if (level === '2') h2++;
        }
      }
    });
    var hasToc = hasTag(contentDoc, 'text:table-of-content');
    var hasHeader = hasTag(stylesDoc, 'style:header') || hasTag(contentDoc, 'style:header');
    var hasFooter = hasTag(stylesDoc, 'style:footer') || hasTag(contentDoc, 'style:footer');
    var hasPageNumber = hasTag(contentDoc, 'text:page-number') || hasTag(stylesDoc, 'text:page-number');
    var hasImage = hasTag(contentDoc, 'draw:image');
    var hasTable = hasTag(contentDoc, 'table:table');

    function detailFound(found, singular, plural) {
      return found ? singular : plural;
    }

    var ro = langOf(lang) === 'ro';
    return [
      {
        id: 'headings-real', max: 20, passed: h1 >= 1 && h2 >= 1,
        points: (h1 >= 1 && h2 >= 1) ? 20 : 0,
        detail: ro
          ? ('Găsite ' + h1 + ' paragrafe Heading 1 și ' + h2 + ' paragrafe Heading 2.' +
             (h1 < 1 ? ' Lipsește Heading 1.' : '') + (h2 < 1 ? ' Lipsește Heading 2.' : ''))
          : ('Found ' + h1 + ' Heading 1 and ' + h2 + ' Heading 2 paragraphs.' +
             (h1 < 1 ? ' Heading 1 is missing.' : '') + (h2 < 1 ? ' Heading 2 is missing.' : ''))
      },
      {
        id: 'toc', max: 20, passed: hasToc, points: hasToc ? 20 : 0,
        detail: ro
          ? (hasToc ? 'Cuprinsul (text:table-of-content) există în document.' : 'Nu există niciun cuprins (Insert → Table of Contents).')
          : (hasToc ? 'The table of contents (text:table-of-content) exists in the document.' : 'No table of contents (Insert → Table of Contents).')
      },
      {
        id: 'header', max: 10, passed: hasHeader, points: hasHeader ? 10 : 0,
        detail: detailFound(hasHeader,
          ro ? 'Antetul există în stilul de pagină.' : 'The header exists in the page style.',
          ro ? 'Nu există niciun antet (Insert → Header and Footer → Header).' : 'No header (Insert → Header and Footer → Header).')
      },
      {
        id: 'footer', max: 10, passed: hasFooter, points: hasFooter ? 10 : 0,
        detail: detailFound(hasFooter,
          ro ? 'Subsolul există în stilul de pagină.' : 'The footer exists in the page style.',
          ro ? 'Nu există niciun subsol (Insert → Header and Footer → Footer).' : 'No footer (Insert → Header and Footer → Footer).')
      },
      {
        id: 'page-number', max: 15, passed: hasPageNumber, points: hasPageNumber ? 15 : 0,
        detail: detailFound(hasPageNumber,
          ro ? 'Câmpul cu numărul paginii (text:page-number) există.' : 'The page-number field (text:page-number) exists.',
          ro ? 'Nu există niciun câmp cu numărul paginii (Insert → Page Number).' : 'No page-number field (Insert → Page Number).')
      },
      {
        id: 'image', max: 15, passed: hasImage, points: hasImage ? 15 : 0,
        detail: detailFound(hasImage,
          ro ? 'Cel puțin o imagine (draw:image) există în document.' : 'At least one image (draw:image) exists in the document.',
          ro ? 'Nu există nicio imagine (Insert → Image).' : 'No image (Insert → Image).')
      },
      {
        id: 'table', max: 10, passed: hasTable, points: hasTable ? 10 : 0,
        detail: detailFound(hasTable,
          ro ? 'Cel puțin un tabel (table:table) există în document.' : 'At least one table (table:table) exists in the document.',
          ro ? 'Nu există niciun tabel (Table → Insert Table).' : 'No table (Table → Insert Table).')
      }
    ];
  }

  /* ---------------- Calc checks ---------------- */

  // Case-insensitive function match: the name must be followed by "(" and
  // must not be part of a longer word (e.g. MYSUM( or SUMMARY( do not count).
  function hasFunction(formulas, fn) {
    var re = new RegExp('(^|[^A-Za-z])' + fn + '\\s*\\(', 'i');
    for (var i = 0; i < formulas.length; i++) {
      if (re.test(formulas[i])) return true;
    }
    return false;
  }

  function calcChecks(contentDoc, contentText, allTexts, lang) {
    var formulas = [];
    var cells = contentDoc.getElementsByTagName('table:table-cell');
    for (var i = 0; i < cells.length; i++) {
      var f = cells[i].getAttribute('table:formula');
      if (f) formulas.push(f);
    }
    var hasAbs = false;
    for (var j = 0; j < formulas.length; j++) {
      if (formulas[j].indexOf('$') !== -1) { hasAbs = true; break; }
    }
    var hasSum = hasFunction(formulas, 'SUM');
    var hasAvg = hasFunction(formulas, 'AVERAGE');
    var hasIf = hasFunction(formulas, 'IF');
    var hasVlookup = hasFunction(formulas, 'VLOOKUP');
    var hasChart = false;
    allTexts.forEach(function (text) {
      if (text.indexOf('<chart:chart') !== -1) hasChart = true;
    });
    var hasSortFilter = contentText.indexOf('table:database-range') !== -1 ||
      contentText.indexOf('style:map') !== -1 ||
      contentText.indexOf('table:data-pilot-table') !== -1;

    var ro = langOf(lang) === 'ro';
    function fnDetail(found, fn) {
      if (found) return ro ? ('Funcția ' + fn + ' apare în cel puțin o formulă.') : ('The ' + fn + ' function appears in at least one formula.');
      return ro ? ('Nicio formulă nu folosește ' + fn + '.') : ('No formula uses ' + fn + '.');
    }
    return [
      {
        id: 'formulas', max: 15, passed: formulas.length >= 3,
        points: formulas.length >= 3 ? 15 : 0,
        detail: ro
          ? ('Găsite ' + formulas.length + ' celule cu formule (minim 3).')
          : ('Found ' + formulas.length + ' cells with formulas (at least 3 needed).')
      },
      {
        id: 'abs-ref', max: 15, passed: hasAbs, points: hasAbs ? 15 : 0,
        detail: ro
          ? (hasAbs ? 'Cel puțin o formulă conține $ (referință absolută).' : 'Nicio formulă nu conține $ — fixează o referință cu $ (de exemplu $E$1).')
          : (hasAbs ? 'At least one formula contains $ (absolute reference).' : 'No formula contains $ — lock a reference with $ (for example $E$1).')
      },
      { id: 'sum', max: 10, passed: hasSum, points: hasSum ? 10 : 0, detail: fnDetail(hasSum, 'SUM') },
      { id: 'average', max: 10, passed: hasAvg, points: hasAvg ? 10 : 0, detail: fnDetail(hasAvg, 'AVERAGE') },
      { id: 'if', max: 10, passed: hasIf, points: hasIf ? 10 : 0, detail: fnDetail(hasIf, 'IF') },
      {
        id: 'vlookup', max: 15, passed: hasVlookup, points: hasVlookup ? 15 : 0,
        detail: fnDetail(hasVlookup, 'VLOOKUP')
      },
      {
        id: 'chart', max: 15, passed: hasChart, points: hasChart ? 15 : 0,
        detail: ro
          ? (hasChart ? 'O diagramă (chart:chart) există în fișier.' : 'Nicio diagramă (Insert → Chart).')
          : (hasChart ? 'A chart (chart:chart) exists in the file.' : 'No chart (Insert → Chart).')
      },
      {
        id: 'sort-filter-conditional', max: 10, passed: hasSortFilter, points: hasSortFilter ? 10 : 0,
        detail: ro
          ? (hasSortFilter ? 'Găsit un interval de bază de date (AutoFilter/sortare), formatare condiționată sau tabel pivot.' : 'Lipsește sortarea/filtrarea (Data → AutoFilter), formatarea condiționată sau tabelul pivot.')
          : (hasSortFilter ? 'Found a database range (AutoFilter/sort), conditional formatting or a pivot table.' : 'Missing sort/filter (Data → AutoFilter), conditional formatting or a pivot table.')
      }
    ];
  }

  /* ---------------- grade() ---------------- */

  function localizeError(err, lang) {
    var code = (err && err.code) || (err && err.message) || '';
    if (code === 'ERR_NO_ZIP') return t(lang, 'errNoZip');
    if (code === 'ERR_TRUNCATED') return t(lang, 'errTruncated');
    if (code === 'ERR_NO_DECOMPRESS') return t(lang, 'errNoDecompress');
    if (code === 'ERR_ZIP64') return t(lang, 'errZip64');
    if (code === 'ERR_TOO_BIG') return t(lang, 'errTooBig');
    if (code === 'ERR_BOMB') return t(lang, 'errBomb');
    return String((err && err.message) || err);
  }

  function failResult(lang, error) {
    return { score: 0, max: 100, checks: [], error: error };
  }

  function grade(file, kind, lang) {
    lang = langOf(lang);
    var ext = kind === 'writer' ? '.odt' : kind === 'calc' ? '.ods' : null;
    if (!ext) return Promise.resolve(failResult(lang, t(lang, 'errKind')));
    var name = (file && file.name) || '';
    if (name && !new RegExp('\\' + ext + '$', 'i').test(name)) {
      return Promise.resolve(failResult(lang,
        t(lang, 'errWrongExt') + ext + ' (' + name + ').'));
    }
    var bytesP;
    if (!file) {
      return Promise.resolve(failResult(lang, t(lang, 'errRead')));
    }
    if (typeof file.arrayBuffer === 'function') {
      bytesP = file.arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
    } else if (file instanceof ArrayBuffer) {
      bytesP = Promise.resolve(new Uint8Array(file));
    } else if (file instanceof Uint8Array) {
      bytesP = Promise.resolve(file);
    } else {
      return Promise.resolve(failResult(lang, t(lang, 'errRead')));
    }
    return bytesP.then(function (bytes) {
      if (!bytes || bytes.length === 0) throw zipErr('ERR_NO_ZIP');
      if (bytes.length > MAX_FILE_BYTES) throw zipErr('ERR_TOO_BIG');
      return unzip(bytes);
    }).then(function (zip) {
      var contentText = zip.texts.get('content.xml');
      if (!contentText) throw new Error(t(lang, 'errNoContent'));
      var stylesText = zip.texts.get('styles.xml') || '';
      var contentDoc, stylesDoc;
      try {
        contentDoc = parseXml(contentText, 'content.xml', lang);
      } catch (e) {
        throw new Error(t(lang, 'errBadXml') + 'content.xml');
      }
      if (stylesText) {
        try {
          stylesDoc = parseXml(stylesText, 'styles.xml', lang);
        } catch (e) {
          throw new Error(t(lang, 'errBadXml') + 'styles.xml');
        }
      }
      var checks = kind === 'writer'
        ? writerChecks(contentDoc, stylesDoc, contentText, stylesText, lang)
        : calcChecks(contentDoc, contentText, zip.texts, lang);
      var score = 0;
      checks.forEach(function (c) {
        c.name = checkName(lang, c.id);
        score += c.points;
      });
      return { score: score, max: 100, checks: checks };
    }).catch(function (err) {
      // Errors raised by the ZIP layer carry a code (ERR_*); anything else
      // is a human-readable message built above and shown as-is.
      var msg = (err && err.code) ? localizeError(err, lang)
        : (err && err.message) || String(err);
      return failResult(lang, msg);
    });
  }

  /* ---------------- renderResults() ---------------- */

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderResults(container, result, lang) {
    if (!container) return;
    lang = langOf(lang);
    container.innerHTML = '';
    var card = el('div', 'card');
    if (result.error) {
      card.appendChild(el('p', 'warn', result.error));
      container.appendChild(card);
      return;
    }
    var scoreLine = el('p', 'big',
      t(lang, 'score') + ': ' + result.score + ' / ' + result.max);
    card.appendChild(scoreLine);
    var verdict = result.score >= result.max
      ? t(lang, 'verdictPerfect')
      : result.score >= 70 ? t(lang, 'verdictGood') : t(lang, 'verdictLow');
    card.appendChild(el('p', result.score >= result.max ? 'good' : '', verdict));
    var table = document.createElement('table');
    var head = document.createElement('tr');
    [t(lang, 'criterion'), t(lang, 'points'), t(lang, 'details')].forEach(function (h) {
      head.appendChild(el('th', null, h));
    });
    table.appendChild(head);
    (result.checks || []).forEach(function (c) {
      var tr = document.createElement('tr');
      var nameCell = document.createElement('td');
      nameCell.style.textAlign = 'left';
      var mark = el('span', c.passed ? 'good' : 'bad', c.passed ? '✓ ' : '✗ ');
      nameCell.appendChild(mark);
      nameCell.appendChild(document.createTextNode(c.name || c.id));
      var ptsCell = el('td', null, c.points + ' / ' + c.max);
      var detCell = document.createElement('td');
      detCell.style.textAlign = 'left';
      detCell.appendChild(el('span', 'muted', c.detail || ''));
      tr.appendChild(nameCell);
      tr.appendChild(ptsCell);
      tr.appendChild(detCell);
      table.appendChild(tr);
    });
    card.appendChild(table);
    container.appendChild(card);
  }

  window.Grader = {
    grade: grade,
    renderResults: renderResults
  };
})();
