import { useEffect, useRef, useState } from "react";
import reviewData from "@/content/research-review-2026-12.json";

type ReviewSlide = {
  number: number;
  title: string;
  alt: string;
  summary: string;
  qualification: string;
};

type ReviewEdition = {
  edition: string;
  date: string;
  title: string;
  subtitle: string;
  historicalBuild: string;
  pdfFileName: string;
  sourceBytes: number;
  sourceSha256: string;
  pageCount: number;
  rightsNote: string;
  slides: ReviewSlide[];
  relatedSources: { label: string; href: string }[];
};

const edition = reviewData as ReviewEdition;
const assetBase = `${import.meta.env.BASE_URL}evidence/reviews/${edition.edition}/`;
const slideHashPrefix = "#research-review-slide-";

function slideHashIndex(hash: string): number | null {
  if (!hash.startsWith(slideHashPrefix)) return null;
  const number = Number(hash.slice(slideHashPrefix.length));
  return Number.isInteger(number) && number >= 1 && number <= edition.pageCount
    ? number - 1
    : null;
}

export function ResearchReviewArchive() {
  const [selectedIndex, setSelectedIndex] = useState(() =>
    typeof window === "undefined" ? 0 : slideHashIndex(window.location.hash) ?? 0,
  );
  const [viewerOpen, setViewerOpen] = useState(false);
  const viewerRef = useRef<HTMLDetailsElement>(null);
  const selectedSlide = edition.slides[selectedIndex] ?? edition.slides[0];
  const slideLabel = String(selectedSlide.number).padStart(2, "0");

  useEffect(() => {
    const syncSlideHash = () => {
      const index = slideHashIndex(window.location.hash);
      if (index === null) return;
      setSelectedIndex(index);
      setViewerOpen(true);
      if (viewerRef.current) viewerRef.current.open = true;
    };
    syncSlideHash();
    window.addEventListener("hashchange", syncSlideHash);
    return () => window.removeEventListener("hashchange", syncSlideHash);
  }, []);

  const moveSlide = (nextIndex: number) => {
    const boundedIndex = Math.max(0, Math.min(edition.pageCount - 1, nextIndex));
    setSelectedIndex(boundedIndex);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}${slideHashPrefix}${boundedIndex + 1}`,
    );
  };

  return (
    <section
      id="december-2026-research-review"
      className="mx-auto mb-6 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
      aria-labelledby="december-2026-research-review-title"
      data-testid="december-2026-research-review"
    >
      <article className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.7fr)] md:items-start">
          <div>
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              {edition.date} · Eight-slide research archive
            </p>
            <h2
              id="december-2026-research-review-title"
              className="mt-2 text-xl font-bold sm:text-2xl"
            >
              {edition.title}
            </h2>
            <p className="mt-1 text-lg font-semibold text-morgan-cyan">
              {edition.subtitle}
            </p>
            <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">
              The original, image-only presentation is preserved byte for byte.
              Its cover names historical build{" "}
              <code>{edition.historicalBuild ?? "afae5c20377d-clean"}</code>;
              that is not the current website build.
            </p>
            <p className="mt-2 max-w-3xl break-words text-sm leading-6 text-morgan-muted">
              Source: {edition.sourceBytes.toLocaleString("en-US")} bytes ·
              SHA-256 <code>{edition.sourceSha256}</code>
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                className="inline-flex min-h-11 items-center justify-center border border-morgan-line px-3 font-semibold text-morgan-ink underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                href={`${assetBase}${edition.pdfFileName}`}
                download={edition.pdfFileName}
                data-testid="research-review-pdf-download"
              >
                Download original PDF · 9.55 MB
              </a>
            </div>
            <p className="mt-3 max-w-3xl border-l-2 border-morgan-yellow pl-3 text-sm leading-6 text-morgan-muted">
              {edition.rightsNote}
            </p>
          </div>
          <figure className="m-0 w-full max-w-[26rem] md:justify-self-end">
            <img
              className="block h-auto w-full border border-morgan-line"
              src={`${assetBase}cover.webp`}
              width="448"
              height="252"
              alt={edition.slides[0]?.alt ?? "Cover of the December 2026 Research Review."}
              loading="lazy"
              decoding="async"
            />
            <figcaption className="mt-2 text-sm leading-6 text-morgan-muted">
              Original cover · {edition.pageCount} slides · 16:9
            </figcaption>
          </figure>
        </div>

        <details
          id="research-review-viewer"
          ref={viewerRef}
          className="mt-5 border-y border-morgan-line py-3"
          onToggle={(event) => setViewerOpen(event.currentTarget.open)}
          data-testid="research-review-viewer"
        >
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            View presentation · {edition.pageCount} slides
          </summary>
          <div className="mt-4">
            {viewerOpen ? (
              <figure className="m-0">
                <img
                  className="mx-auto block h-auto w-full max-w-[56rem] border border-morgan-line"
                  src={`${assetBase}slide-${slideLabel}.webp`}
                  width="1344"
                  height="756"
                  alt={selectedSlide.alt}
                  loading="eager"
                  decoding="async"
                  data-testid="research-review-current-slide"
                />
                <figcaption className="mt-2 text-center text-sm leading-6 text-morgan-muted">
                  Slide {selectedSlide.number} of {edition.pageCount}: {selectedSlide.title}
                </figcaption>
              </figure>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center border border-morgan-line px-3 font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow disabled:cursor-not-allowed disabled:opacity-60"
                disabled={selectedIndex === 0}
                onClick={() => moveSlide(selectedIndex - 1)}
                data-testid="research-review-previous"
              >
                Previous slide
              </button>
              <label className="flex min-h-11 flex-wrap items-center gap-2 font-semibold">
                <span>Choose a slide</span>
                <select
                  className="min-h-11 border border-morgan-line bg-morgan-panel px-3 text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                  value={selectedIndex}
                  onChange={(event) => moveSlide(Number(event.currentTarget.value))}
                  aria-label="Choose a research review slide"
                  data-testid="research-review-slide-select"
                >
                  {edition.slides.map((slide, index) => (
                    <option key={slide.number} value={index}>
                      {slide.number}. {slide.title}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center border border-morgan-line px-3 font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow disabled:cursor-not-allowed disabled:opacity-60"
                disabled={selectedIndex === edition.pageCount - 1}
                onClick={() => moveSlide(selectedIndex + 1)}
                data-testid="research-review-next"
              >
                Next slide
              </button>
            </div>
            <p className="mt-3 text-center text-sm text-morgan-muted" aria-live="polite">
              Slide {selectedSlide.number} of {edition.pageCount}
            </p>
          </div>
        </details>

        <details
          id="research-review-transcript"
          className="mt-3 border-b border-morgan-line py-3"
          data-testid="research-review-transcript"
        >
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Read the accessible text version and research notes
          </summary>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-morgan-muted">
            This is an editorial text equivalent, not a verbatim OCR transcript.
            It describes each slide and places evidence qualifications next to
            the related claim.
          </p>
          <ol className="mt-4 space-y-4">
            {edition.slides.map((slide) => (
              <li
                id={`research-review-slide-${slide.number}`}
                key={slide.number}
                className="scroll-mt-24 border-l-2 border-morgan-line pl-4"
              >
                <h3 className="text-base font-bold">
                  Slide {slide.number}: {slide.title}
                </h3>
                <p className="mt-1 leading-7 text-morgan-muted">{slide.summary}</p>
                <p className="mt-2 leading-7 text-morgan-muted">
                  <strong className="text-morgan-ink">Research note:</strong>{" "}
                  {slide.qualification}
                </p>
                <a
                  className="mt-2 inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                  href={`${slideHashPrefix}${slide.number}`}
                >
                  View slide {slide.number}
                </a>
              </li>
            ))}
          </ol>
          <nav className="mt-5 flex flex-wrap gap-2" aria-label="Research review source records">
            {edition.relatedSources.map((source) => (
              <a
                key={source.href}
                className="inline-flex min-h-11 items-center border border-morgan-line px-3 text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                href={source.href}
                target="_blank"
                rel="noreferrer"
              >
                {source.label}
              </a>
            ))}
          </nav>
        </details>
      </article>
    </section>
  );
}
