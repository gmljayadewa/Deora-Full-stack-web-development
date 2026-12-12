"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { splitProductDetailLinks } from "@/lib/product-detail-links";
import {
  fieldLabels,
  type ProductLanguage,
} from "@/lib/product-translation-fields";

type Details = {
  productId: string;
  translationEnabled: boolean;
  description?: string;
  ingredients?: string;
  usage?: string;
  safetyInformation?: string;
  storageInstructions?: string;
};

const tabs = [
  { key: "description", label: "Description" },
  { key: "ingredients", label: "Ingredients" },
  { key: "usage", label: "Usage" },
  { key: "safetyInformation", label: "Safety" },
  { key: "storageInstructions", label: "Storage" },
] as const;

// React escapes every text node. Only validated HTTP(S) URLs are clickable;
// arbitrary HTML, scripts and image embeds are never interpreted.
function renderLinks(value: string) {
  return splitProductDetailLinks(value).map((part, index) =>
    part.kind === "link" ? (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all font-medium text-[#285B40] underline underline-offset-2 hover:text-[#194832] focus-visible:outline-2 focus-visible:outline-[#285B40]"
      >
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}

function inlineText(value: string) {
  return value
    .split(/(\*\*[^*\n]+\*\*)/g)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={index}>{renderLinks(part.slice(2, -2))}</strong>
      ) : (
        <span key={index}>{renderLinks(part)}</span>
      ),
    );
}

function DetailText({ value }: { value: string }) {
  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i].trim();
    if (!line || /^#{1,6}$/.test(line)) {
      i++;
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      blocks.push(
        <h3
          key={i}
          className="mt-5 first:mt-0 text-base font-semibold text-[#285B40] sm:text-lg"
        >
          {inlineText(heading[1])}
        </h3>,
      );
      i++;
    } else if (/^[-*•]\s+/.test(line)) {
      const start = i;
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(
          <li key={i}>
            {inlineText(lines[i].trim().replace(/^[-*•]\s+/, ""))}
          </li>,
        );
        i++;
      }
      blocks.push(
        <ul key={start} className="list-disc space-y-1 pl-5">
          {items}
        </ul>,
      );
    } else if (/^(-{3,}|\*{3,})$/.test(line)) {
      blocks.push(<hr key={i} className="border-[#E4E9E1]" />);
      i++;
    } else {
      blocks.push(
        <p key={i} className="whitespace-pre-wrap">
          {inlineText(line)}
        </p>,
      );
      i++;
    }
  }
  return (
    <div
      className="space-y-3 break-words text-sm leading-7 sm:text-base"
      style={{ color: "var(--color-ink)" }}
    >
      {blocks}
    </div>
  );
}

export default function ProductDetailsTabs(details: Details) {
  const uid = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const tabListRef = useRef<HTMLDivElement>(null);

  // Keep the row below the visible navbar, including its mobile hide/show animation.
  useEffect(() => {
    const navbar = document.querySelector<HTMLElement>("header.sticky");
    const tabList = tabListRef.current;
    if (!navbar || !tabList) return;
    const section = sectionRef.current;
    let frame = 0;
    let animating = false;
    const update = () => {
      frame = 0;
      const navbarBottom = Math.max(
        0,
        Math.ceil(navbar.getBoundingClientRect().bottom),
      );
      tabList.style.top = navbarBottom + "px";
      if (section) section.style.scrollMarginTop = navbarBottom + 16 + "px";
      if (animating) schedule();
    };
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    const start = (event: TransitionEvent) => {
      if (
        event.target === navbar &&
        ["transform", "translate"].includes(event.propertyName)
      ) {
        animating = true;
        schedule();
      }
    };
    const stop = (event: TransitionEvent) => {
      if (
        event.target === navbar &&
        ["transform", "translate"].includes(event.propertyName)
      ) {
        animating = false;
        schedule();
      }
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(navbar);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    navbar.addEventListener("transitionrun", start);
    navbar.addEventListener("transitionend", stop);
    navbar.addEventListener("transitioncancel", stop);
    update();
    return () => {
      observer.disconnect();
      section?.style.removeProperty("scroll-margin-top");
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      navbar.removeEventListener("transitionrun", start);
      navbar.removeEventListener("transitionend", stop);
      navbar.removeEventListener("transitioncancel", stop);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  const [active, setActive] = useState(0);
  const [language, setLanguage] = useState<ProductLanguage>("en");
  type Entry = {
    status: "loading" | "ready" | "error";
    translation?: string;
    message?: string;
  };
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const inFlight = useRef(new Set<string>());
  const tab = tabs[active];
  const source = details[tab.key]?.trim() ?? "";
  const cacheKey = (lang: ProductLanguage, index: number) =>
    JSON.stringify([
      details.productId,
      lang,
      tabs[index].key,
      details[tabs[index].key]?.trim() ?? "",
    ]);
  const entry = entries[cacheKey(language, active)];
  const machineTranslated =
    language !== "en" && entry?.status === "ready" && !!entry.translation;
  const value = machineTranslated ? entry.translation : source;

  async function requestTranslation(
    target: ProductLanguage,
    index: number,
    retry = false,
  ) {
    if (!details.translationEnabled || target === "en") return;
    const field = tabs[index].key;
    const original = details[field]?.trim() ?? "";
    if (!original) return;
    const key = cacheKey(target, index);
    if (
      inFlight.current.has(key) ||
      (!retry && entries[key]?.status === "ready")
    )
      return;
    inFlight.current.add(key);
    setEntries((previous) => ({ ...previous, [key]: { status: "loading" } }));
    try {
      const params = new URLSearchParams({
        productId: details.productId,
        language: target,
        field,
      });
      const response = await fetch("/api/products/translate?" + params, {
        cache: "no-store",
      });
      const data = await response.json();
      if (response.status !== 200 || typeof data.translation !== "string") {
        throw new Error(
          data.message ?? "Translation unavailable. English is shown.",
        );
      }
      if (data.source !== original)
        throw new Error(
          "Product details have changed. Refresh this page for the latest information.",
        );
      setEntries((previous) => ({
        ...previous,
        [key]: { status: "ready", translation: data.translation },
      }));
    } catch (error) {
      setEntries((previous) => ({
        ...previous,
        [key]: {
          status: "error",
          message:
            error instanceof Error ? error.message : "Translation unavailable.",
        },
      }));
    } finally {
      inFlight.current.delete(key);
    }
  }

  function selectTab(index: number) {
    if (index !== active && sectionRef.current && tabListRef.current) {
      const sectionTop = sectionRef.current.getBoundingClientRect().top;
      const navbarBottom = Number.parseFloat(tabListRef.current.style.top) || 0;
      // Changing from a long tab to a short one must not leave the new text off-screen.
      if (sectionTop < navbarBottom) {
        window.scrollTo({
          top: window.scrollY + sectionTop - navbarBottom,
          behavior: "instant",
        });
      }
    }
    setActive(index);
    void requestTranslation(language, index);
  }

  function selectLanguage(target: ProductLanguage) {
    setLanguage(target);
    void requestTranslation(target, active);
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    let next: number;
    if (event.key === "ArrowRight") next = (active + 1) % tabs.length;
    else if (event.key === "ArrowLeft")
      next = (active + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    selectTab(next);
    event.currentTarget
      .querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [next]?.focus();
  }

  return (
    <section
      id="product-information"
      ref={sectionRef}
      aria-label="Product information"
      className="mt-8 scroll-mt-36 min-w-0 rounded-xl bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <h2 className="text-lg font-semibold text-[#285B40]">
          Product information
        </h2>
        {details.translationEnabled ? (
          <label className="flex flex-wrap items-center gap-2 text-sm text-[#285B40]">
            Translate with Google
            <select
              value={language}
              onChange={(event) =>
                selectLanguage(event.target.value as ProductLanguage)
              }
              className="min-h-10 rounded-md border border-[#285B40] bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-[#285B40]"
            >
              <option value="en">English (Original)</option>
              <option value="si">සිංහල</option>
              <option value="ta">தமிழ்</option>
            </select>
          </label>
        ) : null}
      </div>
      <div
        ref={tabListRef}
        role="tablist"
        aria-label="Product details"
        onKeyDown={navigate}
        className="sticky top-0 z-20 flex items-stretch gap-1 overflow-x-auto overscroll-x-contain max-[450px]:[scrollbar-width:none] max-[450px]:[&::-webkit-scrollbar]:hidden border-y border-gray-200 bg-white px-2 sm:px-5 sm:gap-3"
      >
        {tabs.map((item, i) => (
          <button
            key={item.key}
            id={`${uid}-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={active === i}
            aria-controls={`${uid}-panel-${i}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => selectTab(i)}
            className={`min-h-12 shrink-0 border-b-2 px-2.5 py-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#285B40] sm:px-5 ${active === i ? "border-[#285B40] text-[#285B40]" : "border-transparent text-gray-600 hover:bg-[#F3F6F0] hover:text-[#285B40]"}`}
          >
            {fieldLabels[language][item.key]}
          </button>
        ))}
      </div>
      {tabs.map((item, i) => (
        <div
          key={item.key}
          id={`${uid}-panel-${i}`}
          role="tabpanel"
          lang={machineTranslated ? language : "en"}
          aria-labelledby={`${uid}-tab-${i}`}
          hidden={active !== i}
          tabIndex={0}
          className="min-h-32 p-4 focus-visible:outline-2 focus-visible:outline-[#285B40] sm:p-5"
        >
          {active === i && (
            <>
              {language !== "en" && source && entry?.status !== "ready" && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-[#E3E9DF] bg-[#F5F7F2] p-3 text-sm text-[#285B40]"
                >
                  <span>
                    {entry?.status === "loading"
                      ? "Translating… Original English text is shown below."
                      : (entry?.message ?? "Original English text is shown.")}
                  </span>
                  {entry?.status !== "loading" && (
                    <button
                      type="button"
                      onClick={() =>
                        void requestTranslation(language, active, true)
                      }
                      className="min-h-10 rounded-md border border-[#285B40] px-3 py-1 font-medium hover:bg-white"
                    >
                      Try again
                    </button>
                  )}
                </div>
              )}
              {value ? (
                <DetailText value={value} />
              ) : (
                <p className="text-sm text-gray-600">
                  Information not yet provided. Please refer to the product
                  label or contact us for details.
                </p>
              )}
              {machineTranslated && (
                <div
                  className="mt-5 space-y-3 border-t border-[#DCE5D9] pt-4 text-xs text-gray-600"
                  lang="en"
                >
                  <a
                    href="https://translate.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 underline"
                  >
                    {/* Official attribution supplied by Google. The text remains visible if the image cannot load. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="https://docs.cloud.google.com/static/translate/images/text-attribution.png"
                      alt="Powered by Google Translate"
                      referrerPolicy="no-referrer"
                      className="max-h-10 max-w-40 object-contain"
                    />
                    Powered by Google Translate
                  </a>
                  <p lang={language}>
                    {language === "si"
                      ? "ස්වයංක්‍රීය පරිවර්තනයේ දෝෂ තිබිය හැක. භාවිතය සහ ආරක්ෂාව සඳහා මුල් ඉංග්‍රීසි උපදෙස් සහ නිෂ්පාදන ලේබලය බලන්න."
                      : "தானியங்கி மொழிபெயர்ப்பில் பிழைகள் இருக்கலாம். பயன்பாடு மற்றும் பாதுகாப்பிற்கு அசல் ஆங்கில வழிமுறைகளையும் தயாரிப்பு லேபிளையும் பார்க்கவும்."}
                  </p>
                  <details>
                    <summary className="cursor-pointer underline">
                      Translation information
                    </summary>
                    <p className="mt-2">
                      THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE.
                      GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE
                      TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES
                      OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF
                      MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
                      NONINFRINGEMENT.
                    </p>
                    <a
                      className="mt-1 block underline"
                      href="https://cloud.google.com/translate"
                      target="_blank"
                      rel="noreferrer"
                    >
                      About Google Cloud Translation
                    </a>
                  </details>
                  <button
                    type="button"
                    onClick={() => selectLanguage("en")}
                    className="min-h-10 rounded-md border border-[#285B40] px-3 py-1 text-sm font-medium text-[#285B40]"
                  >
                    View English original
                  </button>
                  {(tab.key === "usage" ||
                    tab.key === "safetyInformation" ||
                    tab.key === "ingredients" ||
                    tab.key === "storageInstructions") && (
                    <div className="mt-3 rounded-md border border-[#DCE5D9] bg-[#F5F7F2] p-4">
                      <h3 className="mb-2 text-sm font-semibold text-[#285B40]">
                        Original English — refer to the product label
                      </h3>
                      <DetailText value={source} />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ))}
    </section>
  );
}
