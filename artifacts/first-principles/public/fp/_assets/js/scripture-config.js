(function (root) {
  "use strict";

  /* ============================================================
     Centralized Multilingual Scripture Configuration (Option D)
     Shared across /fp/en/, /fp/es/, /fp/fr/, /fp/pt/, /fp/pt-eu/, /fp/zh/
     ============================================================

     Canonical Reference Grammar:
       <USFM>.<SEG>(;<SEG>)*

     Where <USFM> is a 3-character Protestant canonical book code
     from USFM_BOOKS, and each <SEG> is one of:
       - Whole chapter:          <C>              (e.g. PSA.23, 1JN.1)
       - Whole-chapter range:    <C1>-<C2>        (e.g. 1SA.18-20)
       - Single verse:           <C>.<V>          (e.g. JAS.1.12)
       - Contiguous range:       <C>.<V1>-<V2>    (e.g. ACT.2.36-42)
       - Cross-chapter range:    <C1>.<V1>-<C2>.<V2> (e.g. 1JN.1.5-2.2)
       - Discontinuous / mixed:  <C>.<I>(,<I>)+   where <I> is <V> or <V1>-<V2>
                                                  (e.g. GAL.5.16,18,25; 2TI.4.6-8,18)
       - Same-book compound:     <SEG>;<SEG>      (e.g. JHN.1.1-3;3.16)

     Different-book references MUST be separate HTML elements.
  */

  var USFM_BOOKS = {
    GEN: { name: "Genesis", slug: "genesis" },
    EXO: { name: "Exodus", slug: "exodus" },
    LEV: { name: "Leviticus", slug: "leviticus" },
    NUM: { name: "Numbers", slug: "numbers" },
    DEU: { name: "Deuteronomy", slug: "deuteronomy" },
    JOS: { name: "Joshua", slug: "joshua" },
    JDG: { name: "Judges", slug: "judges" },
    RUT: { name: "Ruth", slug: "ruth" },
    "1SA": { name: "1 Samuel", slug: "1-samuel" },
    "2SA": { name: "2 Samuel", slug: "2-samuel" },
    "1KI": { name: "1 Kings", slug: "1-kings" },
    "2KI": { name: "2 Kings", slug: "2-kings" },
    "1CH": { name: "1 Chronicles", slug: "1-chronicles" },
    "2CH": { name: "2 Chronicles", slug: "2-chronicles" },
    EZR: { name: "Ezra", slug: "ezra" },
    NEH: { name: "Nehemiah", slug: "nehemiah" },
    EST: { name: "Esther", slug: "esther" },
    JOB: { name: "Job", slug: "job" },
    PSA: { name: "Psalm", slug: "psalm" },
    PRO: { name: "Proverbs", slug: "proverbs" },
    ECC: { name: "Ecclesiastes", slug: "ecclesiastes" },
    SNG: { name: "Song of Songs", slug: "song-of-songs" },
    ISA: { name: "Isaiah", slug: "isaiah" },
    JER: { name: "Jeremiah", slug: "jeremiah" },
    LAM: { name: "Lamentations", slug: "lamentations" },
    EZK: { name: "Ezekiel", slug: "ezekiel" },
    DAN: { name: "Daniel", slug: "daniel" },
    HOS: { name: "Hosea", slug: "hosea" },
    JOL: { name: "Joel", slug: "joel" },
    AMO: { name: "Amos", slug: "amos" },
    OBA: { name: "Obadiah", slug: "obadiah" },
    JON: { name: "Jonah", slug: "jonah" },
    MIC: { name: "Micah", slug: "micah" },
    NAM: { name: "Nahum", slug: "nahum" },
    HAB: { name: "Habakkuk", slug: "habakkuk" },
    ZEP: { name: "Zephaniah", slug: "zephaniah" },
    HAG: { name: "Haggai", slug: "haggai" },
    ZEC: { name: "Zechariah", slug: "zechariah" },
    MAL: { name: "Malachi", slug: "malachi" },
    MAT: { name: "Matthew", slug: "matthew" },
    MRK: { name: "Mark", slug: "mark" },
    LUK: { name: "Luke", slug: "luke" },
    JHN: { name: "John", slug: "john" },
    ACT: { name: "Acts", slug: "acts" },
    ROM: { name: "Romans", slug: "romans" },
    "1CO": { name: "1 Corinthians", slug: "1-corinthians" },
    "2CO": { name: "2 Corinthians", slug: "2-corinthians" },
    GAL: { name: "Galatians", slug: "galatians" },
    EPH: { name: "Ephesians", slug: "ephesians" },
    PHP: { name: "Philippians", slug: "philippians" },
    COL: { name: "Colossians", slug: "colossians" },
    "1TH": { name: "1 Thessalonians", slug: "1-thessalonians" },
    "2TH": { name: "2 Thessalonians", slug: "2-thessalonians" },
    "1TI": { name: "1 Timothy", slug: "1-timothy" },
    "2TI": { name: "2 Timothy", slug: "2-timothy" },
    TIT: { name: "Titus", slug: "titus" },
    PHM: { name: "Philemon", slug: "philemon" },
    HEB: { name: "Hebrews", slug: "hebrews" },
    JAS: { name: "James", slug: "james" },
    "1PE": { name: "1 Peter", slug: "1-peter" },
    "2PE": { name: "2 Peter", slug: "2-peter" },
    "1JN": { name: "1 John", slug: "1-john" },
    "2JN": { name: "2 John", slug: "2-john" },
    "3JN": { name: "3 John", slug: "3-john" },
    JUD: { name: "Jude", slug: "jude" },
    REV: { name: "Revelation", slug: "revelation" },
  };

  var LOCALE_DEFAULTS = {
    en: "NIV-2011",
    es: "NVI",
    fr: "SG21",
    pt: "NVI-PT",
    "pt-eu": "NVI-PT",
    zh: "CNVS",
  };

  /* Note: Existing English local JSON files declare version="NIV" without a
     revision year; localEditionVerified is therefore explicitly false until
     provenance/edition verification is established separately. */
  var EDITIONS = {
    "NIV-2011": {
      id: "NIV-2011",
      language: "en",
      translation: "New International Version",
      revision: "2011",
      label: "NIV",
      bgCode: "NIV",
      bgSupported: true,
      localVersionTag: "NIV",
      localEditionVerified: false,
      versification: "protestant",
    },
    "NIV-1984": {
      id: "NIV-1984",
      language: "en",
      translation: "New International Version",
      revision: "1984",
      label: "NIV 1984",
      bgCode: null,
      bgSupported: false,
      localVersionTag: null,
      localEditionVerified: false,
      versification: "protestant",
      unavailableMessage:
        "The NIV 1984 edition requested by this study is not currently available through our Scripture provider. Please consult a copy of the NIV 1984.",
    },
    KJV: {
      id: "KJV",
      language: "en",
      translation: "King James Version",
      revision: "1769",
      label: "KJV",
      bgCode: "KJV",
      bgSupported: true,
      localVersionTag: null,
      localEditionVerified: false,
      versification: "protestant",
    },
    RSV: {
      id: "RSV",
      language: "en",
      translation: "Revised Standard Version",
      revision: "1971",
      label: "RSV",
      bgCode: "RSV",
      bgSupported: true,
      localVersionTag: null,
      localEditionVerified: false,
      versification: "protestant",
    },
    NVI: {
      id: "NVI",
      language: "es",
      translation: "Nueva Versión Internacional",
      revision: "unspecified",
      label: "NVI",
      bgCode: "NVI",
      bgSupported: true,
      localVersionTag: "NVI",
      localEditionVerified: false,
      versification: "protestant",
    },
    SG21: {
      id: "SG21",
      language: "fr",
      translation: "Segond 21",
      revision: "2007",
      label: "SG21",
      bgCode: "SG21",
      bgSupported: true,
      localVersionTag: "SG21",
      localEditionVerified: true,
      versification: "protestant",
    },
    "NVI-PT": {
      id: "NVI-PT",
      language: "pt",
      translation: "Nova Versão Internacional",
      revision: "unspecified",
      label: "NVI-PT",
      bgCode: "NVI-PT",
      bgSupported: true,
      localVersionTag: "NVI-PT",
      localEditionVerified: false,
      versification: "protestant",
    },
    CNVS: {
      id: "CNVS",
      language: "zh",
      translation: "Chinese New Version (Simplified)",
      revision: "unspecified",
      label: "CNVS",
      bgCode: "CNVS",
      bgSupported: true,
      localVersionTag: "CNVS",
      localEditionVerified: false,
      versification: "protestant",
    },
  };

  var OFFLINE_UNAVAILABLE_MESSAGE =
    "This passage is not available offline. Connect to the internet or consult your Bible to read this passage.";

  function parseSegment(seg) {
    if (!seg || typeof seg !== "string") return null;
    var trimmed = seg.trim();

    /* Whole chapter: <C> */
    var whole = /^(\d+)$/.exec(trimmed);
    if (whole) {
      var ch = Number(whole[1]);
      if (ch < 1) return null;
      return { kind: "whole-chapter", chapter: ch, query: String(ch) };
    }

    /* Whole-chapter range: <C1>-<C2> */
    var wholeRange = /^(\d+)-(\d+)$/.exec(trimmed);
    if (wholeRange) {
      var sc = Number(wholeRange[1]);
      var ec = Number(wholeRange[2]);
      if (sc < 1 || ec <= sc) return null;
      return { kind: "whole-chapter-range", startChapter: sc, endChapter: ec, query: sc + "-" + ec };
    }

    /* Cross-chapter range: <C1>.<V1>-<C2>.<V2> */
    var cross = /^(\d+)\.(\d+)-(\d+)\.(\d+)$/.exec(trimmed);
    if (cross) {
      var c1 = Number(cross[1]);
      var v1 = Number(cross[2]);
      var c2 = Number(cross[3]);
      var v2 = Number(cross[4]);
      if (c1 < 1 || v1 < 1 || c2 <= c1 || v2 < 1) return null;
      return {
        kind: "cross-chapter",
        startChapter: c1,
        startVerse: v1,
        endChapter: c2,
        endVerse: v2,
        query: c1 + ":" + v1 + "-" + c2 + ":" + v2,
      };
    }

    /* Single-chapter verse(s): <C>.<spec> */
    var single = /^(\d+)\.(.+)$/.exec(trimmed);
    if (!single) return null;
    var chapter = Number(single[1]);
    if (chapter < 1) return null;
    var spec = single[2];

    /* Single verse: <V> */
    if (/^\d+$/.test(spec)) {
      var v = Number(spec);
      if (v < 1) return null;
      return { kind: "single-verse", chapter: chapter, verse: v, query: chapter + ":" + v };
    }

    /* Contiguous range: <V1>-<V2> */
    var range = /^(\d+)-(\d+)$/.exec(spec);
    if (range) {
      var start = Number(range[1]);
      var end = Number(range[2]);
      if (start < 1 || end < start) return null;
      return {
        kind: "contiguous-range",
        chapter: chapter,
        startVerse: start,
        endVerse: end,
        query: chapter + ":" + start + "-" + end,
      };
    }

    /* Discontinuous / mixed list: <item>(,<item>)+ */
    var items = spec.split(",");
    if (items.length < 2) return null;
    var normalizedItems = [];
    for (var i = 0; i < items.length; i++) {
      var part = items[i].trim();
      if (/^\d+$/.test(part)) {
        var n = Number(part);
        if (n < 1) return null;
        normalizedItems.push(String(n));
      } else {
        var r = /^(\d+)-(\d+)$/.exec(part);
        if (!r) return null;
        var a = Number(r[1]);
        var b = Number(r[2]);
        if (a < 1 || b < a) return null;
        normalizedItems.push(a + "-" + b);
      }
    }
    return {
      kind: "discontinuous",
      chapter: chapter,
      items: normalizedItems,
      query: chapter + ":" + normalizedItems.join(", "),
    };
  }

  function parseCanonicalRef(rawRef) {
    if (!rawRef || typeof rawRef !== "string") {
      return { valid: false, error: "empty canonical reference" };
    }
    var trimmed = rawRef.trim();
    var dotIdx = trimmed.indexOf(".");
    if (dotIdx <= 0) {
      return { valid: false, error: "missing book/chapter separator" };
    }
    var bookCode = trimmed.slice(0, dotIdx).toUpperCase();
    var book = USFM_BOOKS[bookCode];
    if (!book) {
      return { valid: false, error: "unknown USFM book code: " + bookCode };
    }
    var rest = trimmed.slice(dotIdx + 1);
    if (!rest) {
      return { valid: false, error: "missing chapter/verse specification" };
    }
    var rawSegments = rest.split(";");
    var segments = [];
    for (var i = 0; i < rawSegments.length; i++) {
      var parsed = parseSegment(rawSegments[i]);
      if (!parsed) {
        return { valid: false, error: "invalid reference segment: " + rawSegments[i] };
      }
      segments.push(parsed);
    }

    var format = segments.length > 1 ? "compound-same-book" : segments[0].kind;
    var querySpec = segments.map(function (s) { return s.query; }).join("; ");
    var displayRef = book.name + " " + querySpec;

    var localSlug = null;
    if (segments.length === 1 && segments[0].kind === "single-verse") {
      localSlug = book.slug + "-" + segments[0].chapter + "-" + segments[0].verse;
    } else if (segments.length === 1 && segments[0].kind === "contiguous-range") {
      localSlug =
        book.slug + "-" + segments[0].chapter + "-" + segments[0].startVerse + "-" + segments[0].endVerse;
    }

    return {
      valid: true,
      canonical: bookCode + "." + rest,
      bookCode: bookCode,
      bookName: book.name,
      bookSlug: book.slug,
      segments: segments,
      format: format,
      displayRef: displayRef,
      localSlug: localSlug,
    };
  }

  function resolveEdition(locale, explicitVersion) {
    if (explicitVersion && typeof explicitVersion === "string" && explicitVersion.trim()) {
      var requested = explicitVersion.trim().toUpperCase();
      var found = EDITIONS[requested];
      if (found) {
        return Object.assign({ known: true, explicit: true, requested: explicitVersion.trim() }, found);
      }
      return {
        known: false,
        explicit: true,
        requested: explicitVersion.trim(),
        id: requested,
        label: explicitVersion.trim(),
        bgCode: null,
        bgSupported: false,
        localEditionVerified: false,
        unavailableMessage:
          "The " + explicitVersion.trim() + " edition requested by this study is not currently available through our Scripture provider.",
      };
    }

    var normalizedLocale = (locale || "en").toLowerCase();
    var defaultId = LOCALE_DEFAULTS[normalizedLocale] || LOCALE_DEFAULTS.en;
    var edition = EDITIONS[defaultId];
    return Object.assign({ known: true, explicit: false, locale: normalizedLocale }, edition);
  }

  function buildBibleGatewayUrl(canonicalRef, locale, explicitVersion) {
    var parsed = typeof canonicalRef === "string" ? parseCanonicalRef(canonicalRef) : canonicalRef;
    if (!parsed || !parsed.valid) {
      return { ok: false, reason: "invalid-reference", error: parsed ? parsed.error : "invalid reference" };
    }
    var edition = resolveEdition(locale, explicitVersion);
    if (!edition.known || !edition.bgSupported || !edition.bgCode) {
      return {
        ok: false,
        reason: "unsupported-edition",
        displayRef: parsed.displayRef,
        edition: edition,
        message:
          edition.unavailableMessage ||
          "The requested Bible edition (" + edition.label + ") is not available through our Scripture provider.",
      };
    }
    var url =
      "https://www.biblegateway.com/passage/?search=" +
      encodeURIComponent(parsed.displayRef) +
      "&version=" +
      encodeURIComponent(edition.bgCode);
    return {
      ok: true,
      url: url,
      query: parsed.displayRef,
      displayRef: parsed.displayRef,
      parsed: parsed,
      edition: edition,
    };
  }

  var api = {
    USFM_BOOKS: USFM_BOOKS,
    LOCALE_DEFAULTS: LOCALE_DEFAULTS,
    EDITIONS: EDITIONS,
    OFFLINE_UNAVAILABLE_MESSAGE: OFFLINE_UNAVAILABLE_MESSAGE,
    parseCanonicalRef: parseCanonicalRef,
    resolveEdition: resolveEdition,
    buildBibleGatewayUrl: buildBibleGatewayUrl,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.FPScriptureConfig = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
