let phrases;
let phrasesGlobal;
let bibles = {
  en: "NIV",
  es: "NVI",
};

function hideSpinner() {
  const main = document.querySelector(".master-container");
  const spinner = document.querySelector("#spinner");

  spinner?.classList.add("d-none");
  main?.classList.remove("d-none");
}

function getPhrase(key) {
  return phrases[key];
}

function getGlobalPhrase(key) {
  return phrasesGlobal[key];
}

const failedLocalScriptureSlugs = new Set();

function showScriptureMessageModal(titleText, messageHtmlOrText, isHtml = false) {
  const scriptureModal = document.querySelector("#scriptureModal");
  const triggerEl = document.activeElement;
  const title = scriptureModal?.querySelector(".modal-title");
  const body = scriptureModal?.querySelector(".modal-body");
  if (title) title.textContent = titleText || "Scripture reference";
  if (body) {
    if (isHtml) body.innerHTML = messageHtmlOrText;
    else body.textContent = messageHtmlOrText;
  }
  if (scriptureModal && window.bootstrap) {
    if (triggerEl && typeof triggerEl.focus === "function") {
      scriptureModal.addEventListener(
        "hidden.bs.modal",
        () => {
          setTimeout(() => {
            if (triggerEl.isConnected) triggerEl.focus();
          }, 0);
        },
        { once: true },
      );
    }
    const modalInstance =
      typeof bootstrap.Modal.getOrCreateInstance === "function"
        ? bootstrap.Modal.getOrCreateInstance(scriptureModal)
        : new bootstrap.Modal(scriptureModal);
    modalInstance.show();
  }
}

function showUnavailableScripture(reference, customMessage) {
  showScriptureMessageModal(
    reference || "Scripture reference",
    customMessage || "This passage is not available in the offline scripture library.",
  );
}

function linkifyCanonicalScriptures(lang) {
  const cfg = window.FPScriptureConfig;
  if (!cfg) return;

  document.querySelectorAll("[data-scripture-ref]").forEach((item) => {
    const rawRef = item.getAttribute("data-scripture-ref");
    const explicitVersion = item.getAttribute("data-scripture-version") || null;
    const offlineAttr = item.getAttribute("data-scripture-offline");
    const parsed = cfg.parseCanonicalRef(rawRef);
    const edition = cfg.resolveEdition(lang, explicitVersion);

    if (!parsed.valid) return;

    const modalTitle = `${parsed.displayRef} (${edition.label})`;

    /* Unsupported edition (e.g. NIV-1984): never silently substitute another edition */
    if (!edition.known || !edition.bgSupported) {
      item.classList.add("scriptureLink", "scriptureLink--unavailable");
      item.setAttribute("role", "button");
      item.setAttribute("tabindex", "0");
      item.setAttribute("aria-label", `${parsed.displayRef} (${edition.label}) — edition not available`);
      const openEditionUnavailable = () =>
        showUnavailableScripture(
          modalTitle,
          edition.unavailableMessage ||
            `The ${edition.label} edition requested by this study is not currently available through our Scripture provider.`,
        );
      item.addEventListener("click", openEditionUnavailable);
      item.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openEditionUnavailable();
        }
      });
      return;
    }

    const bg = cfg.buildBibleGatewayUrl(parsed, lang, explicitVersion);
    const canTryLocal =
      offlineAttr === "true" &&
      Boolean(parsed.localSlug) &&
      Boolean(edition.localEditionVerified) &&
      !failedLocalScriptureSlugs.has(parsed.localSlug);

    /* Known unavailable local resource -> native external hyperlink (Option D) */
    if (!canTryLocal) {
      let linkEl = item;
      if (item.tagName !== "A") {
        linkEl = document.createElement("a");
        linkEl.innerHTML = item.innerHTML;
        for (const attr of Array.from(item.attributes)) {
          if (attr.name !== "role" && attr.name !== "tabindex") {
            linkEl.setAttribute(attr.name, attr.value);
          }
        }
        item.replaceWith(linkEl);
      }
      linkEl.setAttribute("href", bg.url);
      linkEl.setAttribute("target", "_blank");
      linkEl.setAttribute("rel", "noopener noreferrer");
      linkEl.classList.add("scriptureLink", "scriptureLink--external");
      linkEl.setAttribute(
        "aria-label",
        `Read ${parsed.displayRef} (${edition.label}) on Bible Gateway (opens in a new tab)`,
      );

      /* Offline graceful fallback: intercept only when browser reports offline */
      linkEl.addEventListener("click", (event) => {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          event.preventDefault();
          showUnavailableScripture(modalTitle, cfg.OFFLINE_UNAVAILABLE_MESSAGE);
        }
      });
      return;
    }

    /* Expected local resource with graceful external fallback on unexpected failure */
    item.classList.add("scriptureLink");
    item.setAttribute("role", "button");
    item.setAttribute("tabindex", "0");
    const openLocalWithFallback = () => {
      if (failedLocalScriptureSlugs.has(parsed.localSlug)) {
        showScriptureMessageModal(
          modalTitle,
          `<p>This passage could not be loaded locally.</p><p><a class="btn btn-light border border-dark" href="${bg.url}" target="_blank" rel="noopener noreferrer">Read ${parsed.displayRef} (${edition.label}) on Bible Gateway</a></p>`,
          true,
        );
        return;
      }
      showLocalScripture(parsed.localSlug, parsed.displayRef, true, () => {
        failedLocalScriptureSlugs.add(parsed.localSlug);
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          showUnavailableScripture(modalTitle, cfg.OFFLINE_UNAVAILABLE_MESSAGE);
        } else {
          showScriptureMessageModal(
            modalTitle,
            `<p>This passage could not be loaded locally.</p><p><a class="btn btn-light border border-dark" href="${bg.url}" target="_blank" rel="noopener noreferrer">Read ${parsed.displayRef} (${edition.label}) on Bible Gateway</a></p>`,
            true,
          );
        }
      });
    };
    item.addEventListener("click", openLocalWithFallback);
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLocalWithFallback();
      }
    });
  });
}

function linkifyScriptures() {
  const htmlEl = document.querySelector("html");

  if (!htmlEl.hasAttribute("lang")) return;

  let lang = htmlEl.getAttribute("lang");

  document.querySelectorAll("[data-scripture]").forEach((item) => {
    if (!bibles[lang]) lang = "en";

    const data = item.getAttribute("data-scripture")?.split(",") || [];
    const book = data[0];
    const chapter = data[1];
    const verseFrom = data[2];
    const verseTo = data[3] ? data[3] : null;
    const slug = verseTo
      ? `${book}-${chapter}-${verseFrom}-${verseTo}`
          .toLowerCase()
          .replaceAll(" ", "-")
      : `${book}-${chapter}-${verseFrom}`.toLowerCase().replaceAll(" ", "-");

    item.addEventListener("click", () =>
      showLocalScripture(
        slug,
        item.getAttribute("data-scripture-title"),
        item.getAttribute("data-scripture-offline") !== "false",
      ),
    );
    item.classList.add("scriptureLink");
  });

  linkifyCanonicalScriptures(htmlEl.getAttribute("lang") || "en");
}

function getLanguageRoot(lang) {
  switch (window.location.host) {
    case "usd21developers.github.io":
      return `https://usd21developers.github.io/first-principles-2025/fp/${lang}`;
    default:
      return `${window.location.origin}/fp/${lang}`;
  }
}

function showLocalScripture(slug, reference, hasLocalText = true, onUnavailable = null) {
  if (!hasLocalText) {
    if (typeof onUnavailable === "function") onUnavailable();
    else showUnavailableScripture(reference);
    return Promise.resolve(false);
  }

  return new Promise((resolve, reject) => {
    const htmlEl = document.querySelector("html");
    const lang = htmlEl.getAttribute("lang") || "en";
    const assetBase = `${getLanguageRoot(lang)}/_assets`;

    const endpoint = `${assetBase}/scriptures/${lang}/${slug}.json`;

    fetch(endpoint)
      .then((res) => {
        if (!res.ok) throw new Error(`Scripture passage unavailable: ${slug}`);
        return res;
      })
      .then((res) => res.json())
      .then((data) => {
        document.querySelector("#scriptureModal .modal-title").innerHTML =
          `${data.display} <span class="bibleVersion">(${data.version})</span>`;

        let modalBody = "";

        if (data.verses.length === 1) {
          const verseText = data.verses[0][1];
          modalBody = verseText;
        } else {
          data.verses.forEach((verse) => {
            const verseNum = verse[0];
            const verseText = verse[1];
            modalBody =
              modalBody +
              `
                <tr>
                  <td valign="top" class="ps-0">
                    ${verseText}
                  </div>
                  <td valign="top" class="pe-0 text-nowrap text-end">
                    <span class="verseNum d-inline-block p-1 ms-2 mb-2 bg-light border border-dark" inert>${verseNum}</span>
                  </td>
                </tr>
              `;
          });
        }

        modalBody = `<table class="table verses">${modalBody}</table>`;

        const searchTerm = `${data.book} ${data.chapter}`;
        const href = `https://www.biblegateway.com/passage/?search=${encodeURIComponent(searchTerm)}&version=${encodeURIComponent(data.version)}`;

        let expandButton = `
          <div class="text-end">
            <hr>
            <a class="btn btn-light border border-dark my-3" href="${href}" target="_blank" rel="noopener noreferrer">
              <i>${getGlobalPhrase("expand")}</i>
              <img src="${assetBase}/img/icons/chevron-right.svg" />
            </a>
          </div>
        `;

        const platform = localStorage.getItem("platform");
        if (platform && platform === "ios") {
          expandButton = `
            <div class="text-end">
              <hr>
              <a class="btn btn-light border border-dark my-3" href="${href}" rel="noopener noreferrer">
                <i>${getGlobalPhrase("expand")}</i>
                <img src="${assetBase}/img/icons/chevron-right.svg" />
              </a>
            </div>
          `;
        }

        modalBody = modalBody + expandButton;

        document.querySelector("#scriptureModal .modal-body").innerHTML =
          modalBody;

        const scriptureModal = new bootstrap.Modal(
          document.getElementById("scriptureModal"),
        );

        scriptureModal.show();
        resolve(true);
      })
      .catch(() => {
        if (typeof onUnavailable === "function") onUnavailable();
        else showUnavailableScripture(reference);
        resolve(false);
      });
  });
}

async function shareLink() {
  const shareLinkContainerEl = document.querySelector("#shareLinkContainer");
  const shareLinkEl = document.querySelector("#shareLink");

  if (!shareLinkContainerEl || !shareLinkEl) {
    console.warn("Share link elements not found");
    return;
  }

  // Start with current page URL
  const shareUrl = `https://usd21.app/fp/`;

  if (
    !navigator.canShare ||
    !navigator.canShare({ url: shareUrl.toString() })
  ) {
    console.warn("Web Share API not supported or cannot share this URL");
    return;
  }

  // Show share link only if supported
  shareLinkContainerEl.classList.remove("d-none");

  shareLinkEl.addEventListener(
    "click",
    async (event) => {
      event.preventDefault();

      const shareData = {
        title: getGlobalPhrase("shareTitle"),
        text: getGlobalPhrase("shareText"),
        url: shareUrl.toString(),
      };

      try {
        await navigator.share(shareData);
      } catch (err) {
        console.error("Share failed:", err);
      }
    },
    { once: true }, // Prevent duplicate listeners
  );
}

function translate() {
  return new Promise(async (resolve, reject) => {
    let root;
    let globalRoot;
    let endpoint;

    let lang = document.querySelector("html").getAttribute("lang") || "en";
    globalRoot = getLanguageRoot(lang);

    switch (window.location.host) {
      case "127.0.0.1:5500":
        root = window.location.href.replace("index.html", "");
        endpoint = `${root}i18n/${lang}.json`;
        break;
      default:
        root = new URL("./", window.location.href).href;
        endpoint = `${root}i18n/${lang}.json`;
    }

    try {
      phrases = await fetch(endpoint).then((res) => res.json());
    } catch (err) {
      console.log(err);
      return resolve(err);
    }

    try {
      phrasesGlobal = await fetch(
        `${globalRoot}/i18n-global/${lang}.json`,
      ).then((res) => res.json());
    } catch (err) {
      console.log(err);
      return resolve(err);
    }

    document.querySelectorAll("[data-i18n]").forEach((item) => {
      const key = item.getAttribute("data-i18n");
      const phrase = phrases[key];

      if (phrase) {
        item.innerHTML = phrase;
      }
    });

    document.querySelectorAll("[data-i18n-global]").forEach((item) => {
      const key = item.getAttribute("data-i18n-global");
      const phraseGlobal = phrasesGlobal[key];

      if (phraseGlobal) {
        item.innerHTML = phraseGlobal;
      }
    });

    const decorationsEndpoint = `./i18n/${lang}-decorations.json`;

    fetch(decorationsEndpoint)
      .then((res) => res.json())
      .then((decorations) => {
        for (let i = 0; i < decorations.length; i++) {
          const item = decorations[i];
          let decorated = item.text.translated;

          if (item.decorations.link) {
            decorated = `<a href="${item.decorations.link.href}" ${item.decorations.link.attributes}>${decorated}</a>`;
          }

          if (item.decorations.tags) {
            item.decorations.tags.forEach((tag) => {
              decorated = `<${tag.name} ${tag.attributes}>${decorated}</${tag.name}>`;
            });
          }

          if (item.decorations.bold) {
            decorated = `<strong>${decorated}</strong>`;
          }

          if (item.decorations.italic) {
            decorated = `<em>${decorated}</em>`;
          }

          if (item.decorations.underline) {
            decorated = `<u>${decorated}</u>`;
          }

          const el = document.querySelector(`[data-i18n="${item.key}"]`);

          if (!el) continue;

          let newContent = el.innerHTML;

          newContent = newContent.replace(item.text.translated, decorated);

          el.innerHTML = newContent;
        }

        document.querySelectorAll("[data-alt-i18n]").forEach((img) => {
          const alt = img.getAttribute("data-alt-i18n");
          img.setAttribute("alt", getPhrase(alt));
        });

        const ogTitleEl = document.querySelector("meta[property='og:title']");
        const ogDescriptionEl = document.querySelector(
          "meta[property='og:description']",
        );
        const ogImageAltEl = document.querySelector(
          "meta[property='og:image:alt']",
        );

        ogTitleEl?.setAttribute("content", getGlobalPhrase("shareTitle"));
        ogDescriptionEl?.setAttribute("content", getGlobalPhrase("shareText"));
        ogImageAltEl?.setAttribute("content", getGlobalPhrase("ogImageAlt"));

        return resolve();
      })
      .catch((err) => {
        return resolve();
      });
  });
}

(function stopSpeechOnNav() {
  function stopSpeech() {
    if ("speechSynthesis" in window) {
      speechSynthesis.cancel();
    }
  }

  // Normal page unload
  window.addEventListener("beforeunload", stopSpeech);

  // Page restored from bfcache
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) stopSpeech();
  });

  // On every fresh page load
  document.addEventListener("DOMContentLoaded", stopSpeech);
})();
