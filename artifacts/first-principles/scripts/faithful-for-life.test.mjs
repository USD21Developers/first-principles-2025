import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const fpRoot = fileURLToPath(new URL("../public/fp/", import.meta.url));
const read = (relPath) => readFileSync(resolve(fpRoot, relPath), "utf8");

const EXPECTED_FFL_STUDIES = [
  { slug: "faithful-for-life", title: "Faithful For Life" },
  { slug: "the-lord-is-my-shepherd", title: "The Lord Is My Shepherd" },
  { slug: "king-of-kings-and-lord-of-lords", title: "King Of Kings And Lord Of Lords" },
  { slug: "live-by-the-spirit", title: "Live By The Spirit" },
  { slug: "i-love-your-commands", title: "I Love Your Commands" },
  { slug: "pray-continually", title: "Pray Continually" },
  { slug: "love-in-action", title: "Love In Action" },
  { slug: "christ-in-you", title: "Christ In You (Discipling Relationships)" },
  { slug: "gods-holy-people", title: "God’s Holy People" },
  { slug: "gods-grace-in-the-life-of-every-christian", title: "God’s Grace in the Life of Every Christian" },
  { slug: "worship-the-king", title: "Worship The King" },
  { slug: "give-yourselves-fully", title: "Give Yourselves Fully" },
  { slug: "shepherding-gods-people", title: "Shepherding God’s People" },
  { slug: "personal-finances-and-godly-responsibility-with-money", title: "Personal Finances and Godly Responsibility with Money" },
  { slug: "two-are-better-than-one", title: "Two Are Better Than One" },
  { slug: "spiritual-parenting", title: "Spiritual Parenting" },
  { slug: "complete-unity", title: "Complete Unity" },
  { slug: "hope-in-the-midst-of-grief", title: "Hope in the Midst of Grief" },
];

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    _dump: () => Object.fromEntries(store.entries()),
  };
}

function createFakeElement(tagName) {
  const el = {
    tagName: tagName.toUpperCase(),
    id: "",
    className: "",
    href: "",
    textContent: "",
    innerHTML: "",
    value: "",
    style: {},
    attributes: {},
    children: [],
    listeners: {},
    classList: {
      _set: new Set(),
      add(...cls) { cls.forEach((c) => this._set.add(c)); },
      remove(...cls) { cls.forEach((c) => this._set.delete(c)); },
      contains(c) { return this._set.has(c); },
    },
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
    appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
    insertBefore(child, ref) {
      child.parentNode = this;
      const idx = this.children.indexOf(ref);
      if (idx === -1) this.children.push(child);
      else this.children.splice(idx, 0, child);
      return child;
    },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    querySelector(sel) {
      if (sel === ".jib-btn") return createFakeElement("button");
      return createFakeElement("div");
    },
    focus() {},
  };
  return el;
}

test("Both Additional Studies menus place Faithful For Life between Doctrinal / Conversion and Follow Up Studies", () => {
  for (const route of ["additional-studies", "toc"]) {
    const html = read(`en/${route}/index.html`);
    const doctrinalIdx = html.indexOf("Doctrinal / Conversion");
    const fflHeadingIdx = html.indexOf(">Faithful For Life<");
    const fflLinkIdx = html.indexOf('href="../faithful-for-life/"');
    const fflTitleIdx = html.indexOf("Faithful For Life Bible Studies");
    const followUpIdx = html.indexOf("Follow Up Studies");

    assert.ok(doctrinalIdx > -1, route);
    assert.ok(fflHeadingIdx > doctrinalIdx, `${route}: Faithful For Life after Doctrinal / Conversion`);
    assert.ok(fflLinkIdx > fflHeadingIdx && fflTitleIdx > fflLinkIdx, `${route}: menu item present`);
    assert.ok(followUpIdx > fflTitleIdx, `${route}: Faithful For Life before Follow Up Studies`);
  }

  const addStudiesHead = read("en/additional-studies/index.html").split("</head>")[0];
  assert.doesNotMatch(addStudiesHead, /<li\b/i, "stray <li> removed from <head>");
});

test("Faithful For Life TOC preserves exact canonical titles, ordering, cover artwork, acknowledgments, and has no broken links", () => {
  const html = read("en/faithful-for-life/index.html");

  assert.match(html, /<a class="home_icon" href="\.\.\/toc\/"/);
  assert.match(html, /src="img\/cover\.webp"[^>]*width="640"[^>]*height="1000"/);
  assert.ok(existsSync(resolve(fpRoot, "en/faithful-for-life/img/cover.webp")));

  // Exact published ordering: Foreword -> 18 studies -> Appendix A -> Appendix B
  const orderedLabels = [
    "Foreword",
    ...EXPECTED_FFL_STUDIES.map((s) => s.title.replaceAll("’", "&rsquo;")),
    "Appendix A: Personal Budget",
    "Appendix B: Stages of Grief",
  ];
  let cursor = html.indexOf("<main");
  for (const label of orderedLabels) {
    const pos = html.indexOf(label, cursor);
    assert.ok(pos > cursor, `Expected '${label}' in published order`);
    cursor = pos + label.length;
  }

  // All 21 manuscript entries (Foreword + Studies 1–18 + Appendix A + Appendix B) are active; zero Coming Soon badges remain
  assert.match(html, /<a href="\.\/foreword\/"[^>]*data-ffl-slug="foreword"/);
  for (const s of EXPECTED_FFL_STUDIES) {
    assert.match(html, new RegExp(`<a href="\\./${s.slug}/"[^>]*data-ffl-slug="${s.slug}"`), `Implemented study ${s.slug} must be active`);
  }
  for (const extra of ["appendix-a", "appendix-b"]) {
    assert.match(html, new RegExp(`<a href="\\./${extra}/"[^>]*data-ffl-slug="${extra}"`), `Implemented ${extra} must be active`);
  }
  assert.doesNotMatch(html, /Coming Soon/, "No Coming Soon badges remain once all 21 entries are active");

  // Every local href/src resolves on disk
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const href = match[1];
    if (/^(https?:|mailto:|javascript:|#)/.test(href)) continue;
    assert.ok(existsSync(resolve(fpRoot, "en/faithful-for-life", href)), `Unresolved local path: ${href}`);
  }

  // Publication acknowledgments present and ISBN placeholder omitted
  assert.ok(html.includes("Copyright &copy; 2026 By International Christian Churches"));
  assert.ok(html.includes("chris.adams@usd21.org"));
  assert.doesNotMatch(html, /ISBN:\s*\?\?\?/);

  // Footer links to both TOCs; comments.js is not loaded
  const footer = html.slice(html.indexOf("<footer"));
  assert.ok(footer.includes('href="../toc/"'));
  assert.ok(footer.includes('href="./"'));
  assert.doesNotMatch(html, /comments\.js/);
});

test("global.js resolves Scripture JSON and modal icon from the language root on production and GitHub Pages", async () => {
  const source = read("en/_assets/js/global.js");

  for (const env of [
    {
      host: "usd21.app",
      origin: "https://usd21.app",
      href: "https://usd21.app/fp/en/faithful-for-life/live-by-the-spirit/",
      expectedBase: "https://usd21.app/fp/en/_assets",
    },
    {
      host: "usd21developers.github.io",
      origin: "https://usd21developers.github.io",
      href: "https://usd21developers.github.io/first-principles-2025/fp/en/faithful-for-life/live-by-the-spirit/",
      expectedBase: "https://usd21developers.github.io/first-principles-2025/fp/en/_assets",
    },
  ]) {
    const fetched = [];
    const modalTitle = createFakeElement("h1");
    const modalBody = createFakeElement("div");
    let modalShown = false;

    const sandbox = {
      window: {
        location: { host: env.host, origin: env.origin, href: env.href },
        addEventListener() {},
        bootstrap: { Modal: class { show() { modalShown = true; } } },
      },
      bootstrap: { Modal: class { show() { modalShown = true; } } },
      localStorage: createMemoryStorage(),
      document: {
        addEventListener() {},
        getElementById: () => createFakeElement("div"),
        querySelector: (sel) => {
          if (sel === "html") return { getAttribute: () => "en", hasAttribute: () => true };
          if (sel === "#scriptureModal .modal-title") return modalTitle;
          if (sel === "#scriptureModal .modal-body") return modalBody;
          return createFakeElement("div");
        },
      },
      fetch: async (url) => {
        fetched.push(url);
        return {
          ok: true,
          json: async () => ({
            display: "Romans 3:23",
            version: "NIV",
            book: "Romans",
            chapter: 3,
            verses: [[23, "for all have sinned and fall short of the glory of God,"]],
          }),
        };
      },
      URL,
      console,
    };

    vm.runInNewContext(`${source}\nphrasesGlobal = { expand: "Expand" };`, sandbox);
    sandbox.showLocalScripture("romans-3-23", "Romans 3:23", true);
    await new Promise((r) => setImmediate(r));

    assert.equal(fetched[0], `${env.expectedBase}/scriptures/en/romans-3-23.json`);
    assert.ok(modalBody.innerHTML.includes(`src="${env.expectedBase}/img/icons/chevron-right.svg"`));
    assert.equal(modalShown, true);
  }
});

test("study-nav.js keeps First Principles unchanged and isolates Faithful For Life's 18-study sequence", () => {
  const source = read("en/_assets/js/study-nav.js");

  function runNav(pathname) {
    const parent = createFakeElement("div");
    const footer = createFakeElement("footer");
    parent.appendChild(footer);
    const sandbox = {
      location: { pathname },
      document: {
        createElement: (tag) => createFakeElement(tag),
        querySelector: () => footer,
      },
    };
    vm.runInNewContext(source, sandbox);
    return parent.children.length > 1 ? parent.children[0].innerHTML : null;
  }

  // First Principles study preserved
  const fpNav = runNav("/fp/en/discipleship/");
  assert.ok(fpNav.includes('href="../word/"'));
  assert.ok(fpNav.includes('href="../toc/"'));
  assert.ok(fpNav.includes('href="../kingdom/"'));

  // FFL Study 1 -> Next Study 2, no Prev; Study 2 -> Prev 1 / Next 3; Study 5 -> Prev 4, no Next (Study 6 unimplemented)
  const fflFirst = runNav("/fp/en/faithful-for-life/faithful-for-life/");
  assert.equal((fflFirst.match(/study-nav__btn--placeholder/g) || []).length, 1);
  assert.ok(fflFirst.includes('href="../"'));
  assert.ok(fflFirst.includes('href="../the-lord-is-my-shepherd/"'));

  const fflSecond = runNav("/fp/en/faithful-for-life/the-lord-is-my-shepherd/");
  assert.ok(fflSecond.includes('href="../faithful-for-life/"'));
  assert.ok(fflSecond.includes('href="../king-of-kings-and-lord-of-lords/"'));

  const fflFifth = runNav("/fp/en/faithful-for-life/i-love-your-commands/");
  assert.ok(fflFifth.includes('href="../live-by-the-spirit/"'));
  assert.ok(fflFifth.includes('href="../pray-continually/"'));

  const fflTenth = runNav("/fp/en/faithful-for-life/gods-grace-in-the-life-of-every-christian/");
  assert.ok(fflTenth.includes('href="../gods-holy-people/"'));
  assert.ok(fflTenth.includes('href="../worship-the-king/"'));

  const fflFourteenth = runNav("/fp/en/faithful-for-life/personal-finances-and-godly-responsibility-with-money/");
  assert.ok(fflFourteenth.includes('href="../shepherding-gods-people/"'));
  assert.ok(fflFourteenth.includes('href="../two-are-better-than-one/"'));

  const fflEighteenth = runNav("/fp/en/faithful-for-life/hope-in-the-midst-of-grief/");
  assert.equal((fflEighteenth.match(/study-nav__btn--placeholder/g) || []).length, 1);
  assert.ok(fflEighteenth.includes('href="../complete-unity/"'));
  assert.ok(!fflEighteenth.includes('href="../appendix-a/"'));

  // Foreword & Appendices excluded from numbered sequence
  assert.equal(runNav("/fp/en/faithful-for-life/foreword/"), null);
  assert.equal(runNav("/fp/en/faithful-for-life/appendix-a/"), null);
  assert.equal(runNav("/fp/en/faithful-for-life/appendix-b/"), null);
});

test("journal.js isolates Faithful For Life keys under fp_journal_ffl_<slug> and shares fp_notes_general", () => {
  const source = read("en/_assets/js/journal.js");

  function runJournal(pathname, initialStorage) {
    const storage = createMemoryStorage(initialStorage);
    const byId = new Map();
    const makeTracked = (tag) => {
      const el = createFakeElement(tag);
      const origSet = Object.getOwnPropertyDescriptor(el, "id");
      Object.defineProperty(el, "id", {
        get() { return this._id || ""; },
        set(v) { this._id = v; byId.set(v, this); },
      });
      return el;
    };
    const body = makeTracked("body");
    const sandbox = {
      window: { location: { pathname } },
      localStorage: storage,
      document: {
        readyState: "complete",
        body,
        title: "Test Study",
        createElement: makeTracked,
        getElementById: (id) => {
          if (!byId.has(id)) {
            const el = makeTracked("div");
            el.id = id;
          }
          return byId.get(id);
        },
        querySelector: (sel) => {
          if (sel === "header h1") return { innerText: "Test Study" };
          return null;
        },
        addEventListener() {},
      },
      navigator: {},
      setTimeout,
      clearTimeout,
      console,
    };
    vm.runInNewContext(source, sandbox);
    return { storage, byId };
  }

  const seed = {
    fp_journal_discipleship: JSON.stringify([{ id: "fp1", text: "Existing FP note", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" }]),
    fp_notes_general: JSON.stringify([{ id: "g1", text: "Shared general note", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" }]),
  };

  // Boot on FFL study, open Journal tab, save an entry
  const ffl = runJournal("/fp/en/faithful-for-life/faithful-for-life/", seed);
  const tabCol = ffl.byId.get("journal-tab-col");
  const jTab = tabCol.children[0];
  const nTab = tabCol.children[1];
  jTab.listeners.click[0]();
  ffl.byId.get("journal-textarea").value = "FFL synthetic reflection";
  ffl.byId.get("journal-save").listeners.click[0]();

  const dump = ffl.storage._dump();
  assert.ok(dump["fp_journal_ffl_faithful-for-life"]);
  assert.ok(dump["fp_journal_ffl_faithful-for-life"].includes("FFL synthetic reflection"));
  assert.equal(dump.fp_journal_discipleship, seed.fp_journal_discipleship, "FP journal untouched");
  assert.equal(dump["fp_journal_faithful-for-life"], undefined, "un-namespaced key not written");

  // Shared General Notes badge reflects existing fp_notes_general
  assert.equal(nTab.children[0].textContent, 1);
});

test("toc-journal.js groups both series on Main TOC and filters to FFL-only on Faithful For Life TOC", () => {
  const source = read("en/toc/toc-journal.js");

  function runTocJournal(seriesAttr, storageData) {
    const storage = createMemoryStorage(storageData);
    const byId = new Map();
    const makeTracked = (tag) => {
      const el = createFakeElement(tag);
      Object.defineProperty(el, "id", {
        get() { return this._id || ""; },
        set(v) { this._id = v; byId.set(v, this); },
      });
      return el;
    };
    const body = makeTracked("body");
    if (seriesAttr) body.setAttribute("data-journal-series", seriesAttr);
    const sandbox = {
      localStorage: storage,
      document: {
        readyState: "complete",
        body,
        createElement: makeTracked,
        getElementById: (id) => {
          if (!byId.has(id)) {
            const el = makeTracked("div");
            el.id = id;
          }
          return byId.get(id);
        },
        addEventListener() {},
      },
      navigator: {},
      setTimeout,
      clearTimeout,
      console,
    };
    vm.runInNewContext(source, sandbox);
    const tabCol = byId.get("toc-tab-col");
    const allTab = tabCol.children[tabCol.children.length - 1];
    allTab.listeners.click[0]();
    return { allView: byId.get("toc-panel-all"), tabCol };
  }

  const synthetic = {
    fp_notes_general: JSON.stringify([{ id: "g1", text: "General note", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" }]),
    fp_journal_discipleship: JSON.stringify([{ id: "fp1", text: "FP discipleship note", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" }]),
    "fp_journal_ffl_live-by-the-spirit": JSON.stringify([{ id: "ffl1", text: "FFL Spirit note", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" }]),
  };

  // Main TOC shows General Notes + visually grouped First Principles & Faithful For Life
  const mainToc = runTocJournal(null, synthetic);
  const groupHeadings = mainToc.allView.children
    .filter((c) => c.className === "toc-all-series-heading")
    .map((c) => c.textContent);
  assert.deepEqual(groupHeadings, ["First Principles", "Faithful For Life"]);

  // FFL TOC shows ONLY Faithful For Life journals in the All Journals panel
  const fflToc = runTocJournal("faithful-for-life", synthetic);
  assert.equal(fflToc.allView.children.length, 1);
  assert.equal(fflToc.allView.children[0].children[0].children[1].textContent, "Live By The Spirit");
});

test("language.js registers only implemented English FFL routes and no non-English placeholders", () => {
  const langSrc = read("_assets/js/language.js");
  const implementedRoutes = [
    "faithful-for-life",
    "faithful-for-life/foreword",
    "faithful-for-life/faithful-for-life",
    "faithful-for-life/the-lord-is-my-shepherd",
    "faithful-for-life/king-of-kings-and-lord-of-lords",
    "faithful-for-life/live-by-the-spirit",
    "faithful-for-life/i-love-your-commands",
    "faithful-for-life/pray-continually",
    "faithful-for-life/love-in-action",
    "faithful-for-life/christ-in-you",
    "faithful-for-life/gods-holy-people",
    "faithful-for-life/gods-grace-in-the-life-of-every-christian",
    "faithful-for-life/worship-the-king",
    "faithful-for-life/give-yourselves-fully",
    "faithful-for-life/shepherding-gods-people",
    "faithful-for-life/personal-finances-and-godly-responsibility-with-money",
    "faithful-for-life/two-are-better-than-one",
    "faithful-for-life/spiritual-parenting",
    "faithful-for-life/complete-unity",
    "faithful-for-life/hope-in-the-midst-of-grief",
    "faithful-for-life/appendix-a",
    "faithful-for-life/appendix-b",
  ];
  for (const r of implementedRoutes) {
    assert.equal(langSrc.split(`"${r}"`).length - 1, 1, `${r} registered only in AVAILABLE_ROUTES.en`);
  }
  const allFflMatches = [...langSrc.matchAll(/"(faithful-for-life(?:\/[^"]+)?)"/g)].map((m) => m[1]);
  assert.deepEqual([...allFflMatches].sort(), [...implementedRoutes].sort());
  for (const locale of ["es", "fr", "pt", "pt-eu", "zh"]) {
    assert.equal(existsSync(resolve(fpRoot, locale, "faithful-for-life")), false, locale);
  }
});

test("Pilot study preserves verbatim manuscript text, outline, Scripture metadata, and link integrity", () => {
  const html = read("en/faithful-for-life/faithful-for-life/index.html");

  assert.match(html, /<a class="home_icon" href="\.\.\/"/);
  assert.match(html, /href="\.\.\/ffl-study\.css"/);
  assert.match(html, /id="scriptureModal"[^>]*data-bs-keyboard="true"/);
  assert.doesNotMatch(html, /comments\.js/);

  // Every local href/src resolves on disk
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const href = match[1];
    if (/^(https?:|mailto:|javascript:|#)/.test(href)) continue;
    const diskPath = href.startsWith("/fp/")
      ? resolve(fpRoot, href.slice(4))
      : resolve(fpRoot, "en/faithful-for-life/faithful-for-life", href);
    assert.ok(existsSync(diskPath), `Unresolved local path in pilot study: ${href}`);
  }

  // Key verbatim phrases & typography
  for (const snippet of [
    "Blessed is the one who perseveres under trial",
    "To prepare the future disciple to faithfully follow Jesus all the way from the waters of baptism to our home in Heaven.",
    "<em>hypomon&#275;</em>",
    "Guilt says, &ldquo;I did bad&rdquo; &ndash; but shame says, &ldquo;I am bad!&rdquo;",
    'data-scripture-ref="EPH.4.3" data-scripture-offline="false">v.3</span>',
    'data-scripture-ref="1JN.1" data-scripture-offline="false">1 John 1</span>',
    "<strong>Reflection:</strong> What are the most powerful things you can do now to build faithfulness that will last a lifetime?",
    "<strong>Faith Challenge:</strong> Ask several older disciples about what they have done and are now doing to remain faithful to the end.",
  ]) {
    assert.ok(html.includes(snippet), `Missing expected verbatim snippet: ${snippet}`);
  }

  // All 15 pilot references upgraded to canonical data-scripture-ref
  const canonicalSpans = [...html.matchAll(/data-scripture-ref="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(canonicalSpans, [
    "JAS.1.12",
    "ACT.2.36-42",
    "REV.14.12-13",
    "HEB.12.1-3",
    "JHN.16.7-15",
    "2TH.1.3-4",
    "EPH.4.1-6",
    "MAT.18.15",
    "EPH.4.3",
    "JER.30.21",
    "PHP.1.6",
    "2TH.2.15-17",
    "ACT.20.35",
    "1JN.1",
    "REV.2.10-11",
  ]);
  assert.ok(html.includes('src="/fp/_assets/js/scripture-config.js"'));
  assert.ok(!html.includes("ffl-scripture-note"), "temporary pilot note removed");

  // Footer links to both TOCs
  const footer = html.slice(html.indexOf("<footer"));
  assert.ok(footer.includes('href="../../toc/"'));
  assert.ok(footer.includes('href="../"'));
});

test("scripture-config.js parses all canonical formats, rejects invalid IDs, and enforces edition integrity", async () => {
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const cfg = require(resolve(fpRoot, "_assets/js/scripture-config.js"));

  // All required formats
  const cases = [
    ["JAS.1.12", "single-verse", "James 1:12", "james-1-12"],
    ["ACT.2.36-42", "contiguous-range", "Acts 2:36-42", "acts-2-36-42"],
    ["1JN.1.5-2.2", "cross-chapter", "1 John 1:5-2:2", null],
    ["GAL.5.16,18,25", "discontinuous", "Galatians 5:16, 18, 25", null],
    ["2TI.4.6-8,18", "discontinuous", "2 Timothy 4:6-8, 18", null],
    ["PSA.23", "whole-chapter", "Psalm 23", null],
    ["1JN.1", "whole-chapter", "1 John 1", null],
    ["1SA.18-20", "whole-chapter-range", "1 Samuel 18-20", null],
    ["JHN.1.1-3;3.16", "compound-same-book", "John 1:1-3; 3:16", null],
    ["EPH.4.3", "single-verse", "Ephesians 4:3", "ephesians-4-3"],
    ["HEB.12.1-2", "contiguous-range", "Hebrews 12:1-2", "hebrews-12-1-2"],
  ];
  for (const [ref, format, displayRef, localSlug] of cases) {
    const parsed = cfg.parseCanonicalRef(ref);
    assert.equal(parsed.valid, true, ref);
    assert.equal(parsed.format, format, ref);
    assert.equal(parsed.displayRef, displayRef, ref);
    assert.equal(parsed.localSlug, localSlug, ref);
  }

  // Invalid / ambiguous IDs rejected
  for (const bad of ["", "FOO.1.1", "ACT", "ACT.0.1", "ACT.2.10-5", "1JN.2.1-1.5", "1SA.20-18", "JHN.3.16;ROM.5.8"]) {
    assert.equal(cfg.parseCanonicalRef(bad).valid, false, `Expected invalid: ${bad}`);
  }

  // All 6 locale defaults + KJV override
  for (const [locale, expectedBg] of [
    ["en", "NIV"],
    ["es", "NVI"],
    ["fr", "SG21"],
    ["pt", "NVI-PT"],
    ["pt-eu", "NVI-PT"],
    ["zh", "CNVS"],
  ]) {
    const res = cfg.buildBibleGatewayUrl("ACT.2.36-42", locale);
    assert.equal(res.ok, true, locale);
    assert.equal(
      res.url,
      `https://www.biblegateway.com/passage/?search=Acts%202%3A36-42&version=${encodeURIComponent(expectedBg)}`,
    );
  }

  const kjv = cfg.buildBibleGatewayUrl("ECC.3.1,4", "en", "KJV");
  assert.equal(kjv.ok, true);
  assert.equal(kjv.url, "https://www.biblegateway.com/passage/?search=Ecclesiastes%203%3A1%2C%204&version=KJV");

  // NIV-1984 never silently substitutes NIV 2011; unknown local NIV revision preserved
  const niv84 = cfg.buildBibleGatewayUrl("JHN.14.31", "en", "NIV-1984");
  assert.equal(niv84.ok, false);
  assert.equal(niv84.reason, "unsupported-edition");
  assert.match(niv84.message, /NIV 1984/);
  assert.equal(cfg.EDITIONS["NIV-2011"].localEditionVerified, false);
});

test("global.js enhances canonical references into native external links, handles offline & NIV-1984, and preserves legacy Expand encoding", async () => {
  const cfgSrc = read("_assets/js/scripture-config.js");
  const globalSrc = read("en/_assets/js/global.js");

  const fetched = [];
  const modalTitle = createFakeElement("h1");
  const modalBody = createFakeElement("div");
  let modalShows = 0;

  function makeAttrEl(tag, attrs, text) {
    const el = createFakeElement(tag);
    el.innerHTML = text;
    el.textContent = text;
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    el.replaceWith = (next) => { el._replacedBy = next; };
    return el;
  }

  const extSpan = makeAttrEl("span", { "data-scripture-ref": "ACT.2.36-42", "data-scripture-offline": "false" }, "Acts 2:36-42");
  const niv84Span = makeAttrEl("span", { "data-scripture-ref": "JHN.14.31", "data-scripture-version": "NIV-1984", "data-scripture-offline": "false" }, "John 14:31 NIV 1984");
  const localFailSpan = makeAttrEl("span", { "data-scripture-ref": "ACT.2.36-42", "data-scripture-version": "SG21", "data-scripture-offline": "true" }, "Actes 2:36-42");

  const navState = { onLine: true };
  const sandbox = {
    window: {
      location: { host: "usd21.app", origin: "https://usd21.app", href: "https://usd21.app/fp/en/faithful-for-life/faithful-for-life/" },
      addEventListener() {},
      bootstrap: { Modal: class { show() { modalShows++; } } },
    },
    bootstrap: { Modal: class { show() { modalShows++; } } },
    navigator: navState,
    localStorage: createMemoryStorage(),
    document: {
      addEventListener() {},
      createElement: (tag) => {
        const el = createFakeElement(tag);
        Object.defineProperty(el, "attributes", {
          get() { return Object.entries(this._attrs || {}).map(([name, value]) => ({ name, value })); },
        });
        el._attrs = {};
        el.setAttribute = (k, v) => { el._attrs[k] = String(v); };
        el.getAttribute = (k) => (k in el._attrs ? el._attrs[k] : null);
        return el;
      },
      getElementById: () => createFakeElement("div"),
      querySelector: (sel) => {
        if (sel === "html") return { getAttribute: () => "en", hasAttribute: () => true };
        if (sel === "#scriptureModal") return { querySelector: (s) => (s === ".modal-title" ? modalTitle : modalBody) };
        if (sel === "#scriptureModal .modal-title") return modalTitle;
        if (sel === "#scriptureModal .modal-body") return modalBody;
        return createFakeElement("div");
      },
      querySelectorAll: (sel) => {
        if (sel === "[data-scripture-ref]") return [extSpan, niv84Span, localFailSpan];
        return [];
      },
    },
    fetch: async (url) => {
      fetched.push(url);
      if (url.includes("romans-3-23")) {
        return {
          ok: true,
          json: async () => ({
            display: "Romans 3:23",
            version: "NIV",
            book: "Romans",
            chapter: 3,
            verses: [[23, "synthetic verse"]],
          }),
        };
      }
      return { ok: false, status: 404 };
    },
    URL,
    console,
  };

  // Fix attributes array on extSpan/niv84Span/localFailSpan for Array.from(item.attributes)
  for (const sp of [extSpan, niv84Span, localFailSpan]) {
    const raw = { ...sp.attributes };
    Object.defineProperty(sp, "attributes", {
      get() { return Object.entries(raw).map(([name, value]) => ({ name, value })); },
    });
    sp.getAttribute = (k) => (k in raw ? raw[k] : null);
    sp.setAttribute = (k, v) => { raw[k] = String(v); };
  }

  vm.runInNewContext(`${cfgSrc}\nwindow.FPScriptureConfig = FPScriptureConfig;\n${globalSrc}\nphrasesGlobal = { expand: "Expand" };`, sandbox);
  sandbox.linkifyScriptures();

  // 1. Known unavailable local resource -> native <a>, zero local fetches
  const upgraded = extSpan._replacedBy;
  assert.equal(upgraded.tagName, "A");
  assert.equal(upgraded.getAttribute("href"), "https://www.biblegateway.com/passage/?search=Acts%202%3A36-42&version=NIV");
  assert.equal(upgraded.getAttribute("target"), "_blank");
  assert.equal(upgraded.getAttribute("rel"), "noopener noreferrer");
  assert.equal(fetched.length, 0);

  // 2. Offline click intercepts cleanly and opens honest offline modal
  navState.onLine = false;
  let prevented = false;
  upgraded.listeners.click[0]({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(modalTitle.textContent, "Acts 2:36-42 (NIV)");
  assert.match(modalBody.textContent, /not available offline/i);

  // 3. NIV-1984 opens honest edition-unavailable modal, no link created
  assert.equal(niv84Span._replacedBy, undefined);
  niv84Span.listeners.click[0]();
  assert.equal(modalTitle.textContent, "John 14:31 (NIV 1984)");
  assert.match(modalBody.textContent, /NIV 1984/);

  // 4. Unexpected local failure falls back gracefully with external link & caches failure
  navState.onLine = true;
  localFailSpan.listeners.click[0]();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(fetched.length, 1);
  assert.ok(modalBody.innerHTML.includes("version=SG21"));
  localFailSpan.listeners.click[0]();
  assert.equal(fetched.length, 1, "does not repeat failed local fetch");

  // 5. Legacy Expand link preserves whole-chapter semantics with proper URL encoding
  await sandbox.showLocalScripture("romans-3-23", "Romans 3:23", true);
  assert.ok(modalBody.innerHTML.includes("search=Romans%203&version=NIV"));
});

test("Phase 2A Foreword and Studies 2–5 preserve verbatim manuscript fidelity, authorized Bethlehem fix, NIV-1984 metadata, and link integrity", () => {
  const foreword = read("en/faithful-for-life/foreword/index.html");
  assert.ok(foreword.includes("Raul Moreno"));
  assert.ok(foreword.includes('data-scripture-ref="PSA.27.4" data-scripture-offline="false">Psalms 27:4</span>'));
  assert.ok(foreword.includes("<em>Faithful for Life.</em>"));
  assert.doesNotMatch(foreword, /journal\.js/, "Foreword does not load study journal");
  assert.doesNotMatch(foreword, /study-nav\.js/, "Foreword excluded from numbered study nav");

  const study2 = read("en/faithful-for-life/the-lord-is-my-shepherd/index.html");
  assert.ok(study2.includes('data-scripture-ref="PSA.23" data-scripture-offline="false">Psalm 23</span>*'));
  assert.ok(study2.includes('data-scripture-ref="JHN.15"'));
  assert.ok(study2.includes('data-scripture-ref="JER.30.21"'));
  assert.ok(study2.includes('data-scripture-ref="PSA.73.28"'));
  assert.ok(study2.includes('data-scripture-ref="MIC.6.8"'));
  assert.ok(study2.includes("W. Phillip Keller&rsquo;s classic book"));

  const study3 = read("en/faithful-for-life/king-of-kings-and-lord-of-lords/index.html");
  assert.ok(study3.includes("His birth in Bethlehem two thousand years ago"), "Authorized Jerusalem -> Bethlehem correction preserved");
  assert.doesNotMatch(study3, /His birth in Jerusalem/, "Original Jerusalem replaced in 4B");
  assert.ok(study3.includes("your walk will come to a halt."), "Authorized you're -> your correction applied in 3B");
  assert.doesNotMatch(study3, /you&rsquo;re walk/, "Original you're walk replaced in 3B");
  assert.ok(study3.includes("statements.<sup>1</sup>"), "Augustine superscript preserved pending author review");
  assert.ok(study3.includes('data-scripture-ref="JHN.1.1-3;3.16"'));
  assert.ok(study3.includes('data-scripture-ref="REV.17.14;19.16"'));
  assert.ok(study3.includes('data-scripture-ref="2PE.3.15,18"'));
  assert.ok(study3.includes('data-scripture-ref="JHN.1.3" data-scripture-offline="false">v.3</span>'));

  const study4 = read("en/faithful-for-life/live-by-the-spirit/index.html");
  assert.ok(study4.includes('data-scripture-ref="JHN.6.63;17.17"'));
  assert.ok(study4.includes('data-scripture-ref="GAL.5.16,18,25"'));
  assert.ok(study4.includes("refers to the Spirit as the Spirit of truth"), "Authorized Sprit -> Spirit correction applied in 3D");
  assert.doesNotMatch(study4, /the Sprit\b/, "Original Sprit replaced in 3D");

  const study5 = read("en/faithful-for-life/i-love-your-commands/index.html");
  assert.ok(study5.includes('data-scripture-ref="JHN.14.31" data-scripture-version="NIV-1984" data-scripture-offline="false">John 14:31 NIV 1984</span>'));
  assert.ok(study5.includes('data-scripture-ref="COL.1.24-2.3;3.16"'));
  assert.ok(study5.includes('data-scripture-ref="1JN.1.5;4.8"'));

  // Phase 2B Studies 6–10 fidelity & special reference formats
  const study6 = read("en/faithful-for-life/pray-continually/index.html");
  assert.ok(study6.includes('data-scripture-ref="ACT.1.14,24;2.42;4.24-31;6.4;12.5,11-17"'));
  assert.ok(study6.includes('data-scripture-ref="COL.1.9-14;4.12"'));
  assert.ok(study6.includes('data-scripture-ref="ISA.58"'));

  const study7 = read("en/faithful-for-life/love-in-action/index.html");
  assert.ok(study7.includes('data-scripture-ref="1CO.14.1" data-scripture-version="RSV" data-scripture-offline="false">1 Corinthians 14:1 RSV</span>'));
  assert.ok(study7.includes('data-scripture-ref="ISA.53"'));
  assert.ok(study7.includes('data-scripture-ref="PHM.1.7"'));

  const study8 = read("en/faithful-for-life/christ-in-you/index.html");
  assert.ok(study8.includes("Jesus was a friend to his disciples."));
  assert.ok(study8.includes('data-scripture-ref="JHN.15.15"'));

  const study9 = read("en/faithful-for-life/gods-holy-people/index.html");
  assert.ok(study9.includes('data-scripture-ref="EPH.2.1-3;4.19-20;5.3-5"'));
  assert.ok(study9.includes('data-scripture-ref="2TI.4.6-8,18"'));
  assert.ok(study9.includes('data-scripture-ref="HEB.12.1-2" data-scripture-offline="false">Heb. 12:1-2</span>'));
  assert.ok(study9.includes('data-scripture-ref="1JN.1.5-2.2"'));
  assert.ok(study9.includes('data-scripture-ref="2CO.6.16-7.1"'));

  const study10 = read("en/faithful-for-life/gods-grace-in-the-life-of-every-christian/index.html");
  assert.ok(study10.includes('data-scripture-ref="HEB.13.9" data-scripture-offline="false">Hebrews 13:9</span>'), "Authorized Hebrew 13:9 -> Hebrews 13:9 correction applied in 3B");
  assert.doesNotMatch(study10, />Hebrew 13:9</, "Original Hebrew 13:9 replaced in 3B");
  assert.ok(study10.includes("God - our time, talent, and resources &ndash;"), "Preserved original dashes in Study 10 4E");
  assert.ok(study10.includes("God's grace doesn&rsquo;t just pardon"), "Preserved original straight apostrophe in Study 10 2A");
  assert.ok(study10.includes("God's grace-filled plan."), "Preserved original straight apostrophe in Study 10 3G");
  assert.ok(study10.includes('data-scripture-ref="1CO.3.10;15.10"'));
  assert.ok(study10.includes('data-scripture-ref="2CO.5.14-6.2"'));
  assert.equal((study10.match(/class="ffl-callout ffl-reflection/g) || []).length, 5, "Study 10 has 5 per-section reflections");

  // Phase 2C Studies 11–14 fidelity, authorized editorial fixes, whole-chapter range, and Appendix A cross-links
  const study11 = read("en/faithful-for-life/worship-the-king/index.html");
  assert.ok(study11.includes("<em>shachah</em>"));
  assert.ok(study11.includes('data-scripture-ref="PSA.100.2" data-scripture-offline="false">V.2</span>'));
  assert.ok(study11.includes('data-scripture-ref="PSA.145.5" data-scripture-offline="false">v.5</span>'));
  assert.ok(study11.includes('data-scripture-ref="EPH.3.14" data-scripture-offline="false">v.14</span>'));
  assert.ok(study11.includes("when we come together as the body of Christ"), "Authorized 'we' insertion applied in Study 11 Faith Challenge");
  assert.doesNotMatch(study11, /when come together/, "Original missing pronoun fixed in Study 11");

  const study12 = read("en/faithful-for-life/give-yourselves-fully/index.html");
  assert.ok(study12.includes('data-scripture-ref="1CO.9.16-19;15.58"'));
  assert.ok(study12.includes('data-scripture-ref="2CO.6.4-10;11.21-28"'));
  assert.ok(study12.includes("school&hellip;."), "Authorized unmatched parenthesis removed in Study 12 5B");
  assert.doesNotMatch(study12, /school&hellip;\)\./, "Unmatched closing parenthesis removed in Study 12 5B");

  const study13 = read("en/faithful-for-life/shepherding-gods-people/index.html");
  assert.ok(study13.includes('data-scripture-ref="1SA.18-20" data-scripture-offline="false">1 Samuel 18-20</span>'));
  assert.ok(study13.includes('data-scripture-ref="1TH.2.7-8" data-scripture-offline="false">1 Thess. 2:7-8</span>'));
  assert.ok(study13.includes('data-scripture-ref="ACT.20.28" data-scripture-offline="false">v.28</span>'));
  assert.ok(study13.includes("Shepherds&rsquo; Reflection:"));

  const study14 = read("en/faithful-for-life/personal-finances-and-godly-responsibility-with-money/index.html");
  assert.ok(study14.includes("and urges God&rsquo;s people to use it wisely."), "Authorized urge -> urges correction applied in Study 14 8B");
  assert.doesNotMatch(study14, /and urge God&rsquo;s people/, "Original urge replaced in Study 14 8B");
  assert.ok(study14.includes('(see <a href="../appendix-a/">appendix</a>).'), "Study 14 Reflection links to Appendix A");
  assert.ok(study14.includes('(See <a href="../appendix-a/">Appendix A</a> for an example of a personal budget.)'), "Study 14 Faith Challenge links to Appendix A");
  assert.ok(study14.includes("<em>ekklesia</em>"));

  // Phase 2D Studies 15–18 + Phase 3B authorized Editorial Corrections 8–11 and Appendices A & B fidelity
  const study15 = read("en/faithful-for-life/two-are-better-than-one/index.html");
  assert.ok(study15.includes('data-scripture-ref="1CO.13.4-8" data-scripture-offline="false">1 Corinthians 13:4-8a</span>'));
  assert.ok(study15.includes('data-scripture-ref="1CO.14.1" data-scripture-version="RSV" data-scripture-offline="false">14:1 RSV</span>'));
  assert.ok(study15.includes("Why is Christian marriage &ldquo;good&rdquo;?"), "Correction 8 applied in Study 15 Reflection");
  assert.doesNotMatch(study15, /marriage &ldquo;good\.&rdquo;/, "Original period inside quotes replaced in Study 15");

  const study16 = read("en/faithful-for-life/spiritual-parenting/index.html");
  assert.ok(study16.includes("ffl-subbullets--square"));
  assert.ok(study16.includes("Spiritual Challenge:"));

  const study17 = read("en/faithful-for-life/complete-unity/index.html");
  assert.ok(study17.includes('data-scripture-ref="ROM.8.14-16"'));
  assert.ok(study17.includes('data-scripture-ref="1CO.12.12-13"'));
  assert.ok(study17.includes("one faith, one baptism and one hope will obviously result in one body (church)."), "Correction 9 applied in Study 17 7C");
  assert.doesNotMatch(study17, /one hope and one faith/, "Duplicate second 'one faith' removed in Study 17 7C");

  const study18 = read("en/faithful-for-life/hope-in-the-midst-of-grief/index.html");
  assert.ok(study18.includes('data-scripture-ref="ECC.3.1,4" data-scripture-version="KJV" data-scripture-offline="false">Ecclesiastes 3:1, 4 KJV</span>'));
  assert.ok(study18.includes('(See <a href="../appendix-b/">Appendix B</a> for additional information on the stages of grief.)'));
  assert.ok(study18.includes('more deeply <strong>(<span data-scripture-ref="JOB.42.5" data-scripture-offline="false">Job 42:5</span>)</strong>.'), "Correction 10 applied in Study 18 2D");
  assert.doesNotMatch(study18, /more deeply\. <strong>\(<span data-scripture-ref="JOB\.42\.5"/, "Redundant period before Job 42:5 removed in Study 18 2D");
  assert.ok(study18.includes('<p><em>&ldquo;For we do not have a high priest who is unable to sympathize with our weaknesses.&rdquo;</em>'), "Correction 11 applied in Study 18 Section 1");

  const appA = read("en/faithful-for-life/appendix-a/index.html");
  assert.ok(appA.includes("EXAMPLE Financial Budget"));
  assert.ok(appA.includes("$ 5,059") && appA.includes("$ 41") && appA.includes("Gross Income $6,000"));
  assert.doesNotMatch(appA, /journal\.js/, "Appendix A excluded from study journals");
  assert.doesNotMatch(appA, /study-nav\.js/, "Appendix A excluded from numbered study nav");

  const appB = read("en/faithful-for-life/appendix-b/index.html");
  assert.ok(appB.includes('data-scripture-ref="PSA.30.5" data-scripture-offline="false">Psalm 30:5</span>'));
  assert.ok(appB.includes("Elisabeth Kubler-Ross"));
  assert.doesNotMatch(appB, /journal\.js/, "Appendix B excluded from study journals");
  assert.doesNotMatch(appB, /study-nav\.js/, "Appendix B excluded from numbered study nav");

  // Every local href/src resolves on disk across all 20 imported pages (+ pilot = 21) & zero legacy data-scripture attributes
  for (const slug of [
    "foreword",
    "the-lord-is-my-shepherd",
    "king-of-kings-and-lord-of-lords",
    "live-by-the-spirit",
    "i-love-your-commands",
    "pray-continually",
    "love-in-action",
    "christ-in-you",
    "gods-holy-people",
    "gods-grace-in-the-life-of-every-christian",
    "worship-the-king",
    "give-yourselves-fully",
    "shepherding-gods-people",
    "personal-finances-and-godly-responsibility-with-money",
    "two-are-better-than-one",
    "spiritual-parenting",
    "complete-unity",
    "hope-in-the-midst-of-grief",
    "appendix-a",
    "appendix-b",
  ]) {
    const html = read(`en/faithful-for-life/${slug}/index.html`);
    assert.doesNotMatch(html, /\bdata-scripture="/, `${slug} uses canonical data-scripture-ref only`);
    for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const href = match[1];
      if (/^(https?:|mailto:|javascript:|#)/.test(href)) continue;
      const diskPath = href.startsWith("/fp/")
        ? resolve(fpRoot, href.slice(4))
        : resolve(fpRoot, `en/faithful-for-life/${slug}`, href);
      assert.ok(existsSync(diskPath), `Unresolved local path in ${slug}: ${href}`);
    }
  }
});

test("audit-scriptures.mjs reports canonical references cleanly with series filter and CSV output", async () => {
  const { auditScriptures, formatCanonicalCsv } = await import("./audit-scriptures.mjs");
  const report = auditScriptures({ locale: "en", series: "faithful-for-life" });
  assert.equal(report.issues.length, 0);
  assert.equal(report.summary.legacyCount, 0);
  assert.equal(report.summary.validCanonical, report.summary.canonicalCount);
  assert.equal(report.summary.configuredExternal, report.summary.canonicalCount - 1);
  assert.equal(report.summary.unsupportedEdition, 1);
  assert.equal(report.summary.verifiedExternal, 0);
  assert.ok(report.summary.canonicalCount >= 400);
  const csv = formatCanonicalCsv(report);
  assert.ok(csv.includes('"JAS.1.12"'));
  assert.ok(csv.includes('"1JN.1"'));
  assert.ok(csv.includes('"JHN.14.31"'));
  assert.ok(csv.includes('"NIV-1984"'));
  assert.ok(csv.includes('"RSV"'));
  assert.ok(csv.includes('"KJV"'));
  assert.ok(csv.includes('"1SA.18-20"'));
});

test("Additional Studies en-decorations.json exists and parses as an empty array", () => {
  const raw = read("en/additional-studies/i18n/en-decorations.json");
  assert.deepEqual(JSON.parse(raw), []);
});

test("Generated fp/sw.js precaches shared scripture-config.js, TOC, Foreword, Studies 1–18, Appendices A & B, and decorations assets and excludes source PDF", () => {
  const sw = read("sw.js");
  for (const asset of [
    "_assets/css/theme.css",
    "_assets/js/scripture-config.js",
    "en/additional-studies/i18n/en-decorations.json",
    "en/faithful-for-life/index.html",
    "en/faithful-for-life/logic.js",
    "en/faithful-for-life/style.css",
    "en/faithful-for-life/ffl-study.css",
    "en/faithful-for-life/i18n/en.json",
    "en/faithful-for-life/i18n/en-decorations.json",
    "en/faithful-for-life/img/cover.webp",
    "en/faithful-for-life/foreword/index.html",
    "en/faithful-for-life/faithful-for-life/index.html",
    "en/faithful-for-life/the-lord-is-my-shepherd/index.html",
    "en/faithful-for-life/king-of-kings-and-lord-of-lords/index.html",
    "en/faithful-for-life/live-by-the-spirit/index.html",
    "en/faithful-for-life/i-love-your-commands/index.html",
    "en/faithful-for-life/pray-continually/index.html",
    "en/faithful-for-life/love-in-action/index.html",
    "en/faithful-for-life/christ-in-you/index.html",
    "en/faithful-for-life/gods-holy-people/index.html",
    "en/faithful-for-life/gods-grace-in-the-life-of-every-christian/index.html",
    "en/faithful-for-life/worship-the-king/index.html",
    "en/faithful-for-life/give-yourselves-fully/index.html",
    "en/faithful-for-life/shepherding-gods-people/index.html",
    "en/faithful-for-life/personal-finances-and-godly-responsibility-with-money/index.html",
    "en/faithful-for-life/two-are-better-than-one/index.html",
    "en/faithful-for-life/spiritual-parenting/index.html",
    "en/faithful-for-life/complete-unity/index.html",
    "en/faithful-for-life/hope-in-the-midst-of-grief/index.html",
    "en/faithful-for-life/appendix-a/index.html",
    "en/faithful-for-life/appendix-b/index.html",
  ]) {
    assert.ok(sw.includes(`"url":"${asset}"`), `Missing from precache: ${asset}`);
  }
  assert.doesNotMatch(sw, /20261215-Export-Faithful/);
});

test("Phase 3B centralized adaptive theme (Option D): tokens, WCAG contrast, cross-locale sync, FFL consolidation, TOC opacity, and OS initializer", () => {
  const themeCss = read("_assets/css/theme.css");
  assert.ok(themeCss.includes("--bs-body-bg-rgb: 28, 35, 43;"));
  assert.ok(themeCss.includes("--bs-body-color-rgb: 230, 237, 243;"));
  assert.ok(themeCss.includes("--bs-link-color-rgb: 110, 231, 183;"));
  assert.ok(themeCss.includes(':root:not([data-bs-theme="light"])'));
  assert.ok(themeCss.includes('img[src*="timeline-dots.svg"]'));
  assert.ok(themeCss.includes('img[src*="head-body-diagram.svg"]'));
  assert.ok(themeCss.includes(".study-figure img"));

  // FFL no longer maintains an independent dark-mode media query
  const fflCss = read("en/faithful-for-life/ffl-study.css");
  assert.doesNotMatch(fflCss, /prefers-color-scheme/, "FFL study CSS consolidated onto shared theme tokens");

  // All 6 locales import theme.css, remove TOC opacity: 0.8, and carry byte-for-byte identical OS theme bootstrap
  const locales = ["en", "es", "fr", "pt", "pt-eu", "zh"];
  const bootstrapBlocks = [];
  for (const loc of locales) {
    const gcss = read(`${loc}/_assets/css/global.css`);
    assert.ok(gcss.startsWith('@import url("/fp/_assets/css/theme.css");'), `${loc}/global.css must import theme.css`);

    const tocCss = read(`${loc}/toc/style.css`);
    assert.doesNotMatch(tocCss, /opacity:\s*0\.8/, `${loc}/toc/style.css must not dim foreground text with opacity: 0.8`);

    const pwaJs = read(`${loc}/_assets/js/pwa-install.js`);
    const m = pwaJs.match(/\/\* Shared OS theme initializer[\s\S]*?\}\)\(\);/);
    assert.ok(m, `${loc}/pwa-install.js must contain shared OS theme initializer`);
    bootstrapBlocks.push(m[0]);
  }
  for (let i = 1; i < bootstrapBlocks.length; i++) {
    assert.equal(bootstrapBlocks[i], bootstrapBlocks[0], `Theme initializer must be identical across all 6 locales (${locales[i]})`);
  }

  // Execute the shared initializer in VM to verify initial detection, live change, no-matchMedia fallback, and duplicate-listener guard
  const runInit = ({ initialDark, hasMatchMedia = true, hasMeta = true }) => {
    const attrs = {};
    const metaAttrs = {};
    const mqListeners = [];
    const domListeners = [];
    const mq = hasMatchMedia
      ? {
          matches: initialDark,
          addEventListener(ev, fn) {
            if (ev === "change") mqListeners.push(fn);
          },
        }
      : null;
    const metaEl = {
      setAttribute(k, v) { metaAttrs[k] = v; },
    };
    const sandbox = {
      window: {
        matchMedia: hasMatchMedia ? () => mq : undefined,
      },
      document: {
        documentElement: {
          setAttribute(k, v) { attrs[k] = v; },
          getAttribute(k) { return attrs[k]; },
        },
        querySelector(sel) {
          return sel === 'meta[name="theme-color"]' && hasMeta ? metaEl : null;
        },
        addEventListener(ev, fn) { domListeners.push({ ev, fn }); },
      },
    };
    vm.runInNewContext(bootstrapBlocks[0], sandbox);
    // Re-running must be a no-op (no duplicate listener)
    vm.runInNewContext(bootstrapBlocks[0], sandbox);
    return { attrs, metaAttrs, mqListeners, domListeners };
  };

  const darkRun = runInit({ initialDark: true });
  assert.equal(darkRun.attrs["data-bs-theme"], "dark");
  assert.equal(darkRun.metaAttrs.content, "#0e1217");
  assert.equal(darkRun.mqListeners.length, 1, "Single live change listener registered");
  darkRun.mqListeners[0]({ matches: false });
  assert.equal(darkRun.attrs["data-bs-theme"], "light");
  assert.equal(darkRun.metaAttrs.content, "#555555");
  darkRun.mqListeners[0]({ matches: true });
  assert.equal(darkRun.attrs["data-bs-theme"], "dark");
  assert.equal(darkRun.metaAttrs.content, "#0e1217");

  const fallbackRun = runInit({ initialDark: true, hasMatchMedia: false });
  assert.equal(fallbackRun.attrs["data-bs-theme"], "light", "Missing matchMedia falls back to light");

  // Programmatic WCAG 2.2 contrast ratio verification directly from implemented theme.css tokens
  const parseBlock = (blockText) => {
    const map = {};
    for (const m of blockText.matchAll(/(--fp-[a-z-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
      map[m[1]] = m[2];
    }
    return map;
  };
  const lightBlock = themeCss.match(/:root\s*\{([\s\S]*?)\n\}/)[1];
  const darkBlock = themeCss.match(/html\[data-bs-theme="dark"\]\s*\{([\s\S]*?)\n\}/)[1];
  const L = parseBlock(lightBlock);
  const D = parseBlock(darkBlock);

  const lum = (hex) => {
    const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = n.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const ratio = (a, b) => {
    const la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  for (const [name, T] of [["light", L], ["dark", D]]) {
    assert.ok(ratio(T["--fp-text-primary"], T["--fp-bg-surface"]) >= 7.0, `${name} primary text >= 7:1`);
    assert.ok(ratio(T["--fp-text-heading"], T["--fp-bg-surface"]) >= 7.0, `${name} heading >= 7:1`);
    assert.ok(ratio(T["--fp-text-secondary"], T["--fp-bg-surface"]) >= 7.0, `${name} secondary text >= 7:1`);
    assert.ok(ratio(T["--fp-link"], T["--fp-bg-surface"]) >= 7.0, `${name} link >= 7:1`);
    assert.ok(ratio(T["--fp-text-primary"], T["--fp-bg-quote"]) >= 7.0, `${name} quote >= 7:1`);
    assert.ok(ratio(T["--fp-text-primary"], T["--fp-bg-callout"]) >= 7.0, `${name} callout >= 7:1`);
    assert.ok(ratio(T["--fp-text-primary"], T["--fp-bg-challenge"]) >= 7.0, `${name} challenge >= 7:1`);
    assert.ok(ratio(T["--fp-accent-danger"], T["--fp-bg-surface-alt"]) >= 4.5, `${name} budget danger >= 4.5:1`);
    assert.ok(ratio(T["--fp-accent-info"], T["--fp-bg-surface"]) >= 4.5, `${name} budget info >= 4.5:1`);
    assert.ok(ratio(T["--fp-accent-success"], T["--fp-bg-surface"]) >= 4.5, `${name} budget success >= 4.5:1`);
    assert.ok(ratio(T["--fp-border-strong"], T["--fp-bg-surface"]) >= 3.0, `${name} strong border >= 3:1`);
    assert.ok(ratio(T["--fp-focus"], T["--fp-bg-surface"]) >= 3.0, `${name} focus ring >= 3:1`);
  }
});

test("Phase 3C focus restoration for Scripture message modals and Study Journal drawer", () => {
  const globalJs = read("en/_assets/js/global.js");
  assert.ok(
    globalJs.includes("const triggerEl = document.activeElement;") &&
      globalJs.includes("hidden.bs.modal") &&
      globalJs.includes("triggerEl.focus()") &&
      globalJs.includes("bootstrap.Modal.getOrCreateInstance(scriptureModal)"),
    "showScriptureMessageModal captures trigger element and restores focus on hidden.bs.modal",
  );

  const journalJs = read("en/_assets/js/journal.js");
  assert.ok(
    journalJs.includes("lastTriggerEl = document.activeElement;") &&
      journalJs.includes("lastTriggerEl.focus()") &&
      journalJs.includes("if (focusTimer) { clearTimeout(focusTimer); focusTimer = null; }"),
    "Study Journal drawer captures launcher element, cancels pending focus timer, and restores focus on close",
  );

  const fflCss = read("en/faithful-for-life/ffl-study.css");
  const wrapBlock = fflCss.match(/\.ffl-table-wrap\s*\{([\s\S]*?)\}/);
  assert.ok(
    wrapBlock && /position:\s*relative;/.test(wrapBlock[1]),
    "Appendix A .ffl-table-wrap establishes a positioning context so .visually-hidden table headers do not expand document scrollWidth",
  );
});
