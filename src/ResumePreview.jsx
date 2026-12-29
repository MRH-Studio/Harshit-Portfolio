import PublicLink from "./PublicLink";
import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Maximize2, Minimize2, Minus, Plus, X } from "lucide-react";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "./resume-preview.css";

function PdfPage({ pdf, number, width, scrollRoot, onFailure }) {
  const host = useRef(null),
    paint = useRef(null);
  const [near, setNear] = useState(false),
    [ratio, setRatio] = useState(8.5 / 11);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry.isIntersecting),
      { root: scrollRoot.current, rootMargin: "700px 0px" },
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [scrollRoot]);
  useEffect(() => {
    if (!near || !width) return;
    let active = true,
      task;
    const target = paint.current;
    async function draw() {
      const page = await pdf.getPage(number);
      if (!active) return;
      const natural = page.getViewport({ scale: 1 });
      setRatio(natural.width / natural.height);
      const viewport = page.getViewport({ scale: width / natural.width });
      const density = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(6000000 / (viewport.width * viewport.height)),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width * density);
      canvas.height = Math.ceil(viewport.height * density);
      task = page.render({
        canvasContext: canvas.getContext("2d"),
        canvas,
        viewport,
        transform: [density, 0, 0, density, 0, 0],
        background: "white",
      });
      await task.promise;
      if (active) target.replaceChildren(canvas);
    }
    draw().catch((e) => {
      if (active && e.name !== "RenderingCancelledException")
        onFailure("This PDF page could not be displayed.");
    });
    return () => {
      active = false;
      task?.cancel();
      target.replaceChildren();
    };
  }, [pdf, number, width, near, onFailure]);
  return (
    <div
      ref={host}
      className="resumeSheet"
      style={{ width, aspectRatio: ratio }}
      role="img"
      aria-label={"Resume page " + number + " of " + pdf.numPages}
    >
      <div ref={paint} />
    </div>
  );
}

export default function ResumePreview({ file, onClose }) {
  const titleId = useId(),
    dialog = useRef(null),
    scroll = useRef(null);
  const [documentData, setDocumentData] = useState(null),
    [error, setError] = useState(""),
    [attempt, retry] = useState(0);
  const [available, setAvailable] = useState(0),
    [zoom, setZoom] = useState(100),
    [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const modal = dialog.current,
      previous = document.activeElement,
      overflow = document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow = "hidden";
    const sync = () => setExpanded(document.fullscreenElement === modal);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      modal.close();
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const node = scroll.current,
      measure = () => setAvailable(Math.max(1, node.clientWidth - 24));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let active = true,
      task,
      downloadUrl;
    const controller = new AbortController();
    async function load() {
      const [pdfjs, res] = await Promise.all([
        import("pdfjs-dist/build/pdf.mjs"),
        fetch(file, { signal: controller.signal }),
      ]);
      if (!res.ok) throw Error("The configured PDF is unavailable.");
      const blob = await res.blob(),
        bytes = new Uint8Array(await blob.arrayBuffer());
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      task = pdfjs.getDocument({
        data: bytes,
        isEvalSupported: false,
        cMapUrl: "/assets/pdf-viewer/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/assets/pdf-viewer/standard_fonts/",
        wasmUrl: "/assets/pdf-viewer/wasm/",
      });
      const pdf = await task.promise;
      if (!active) return;
      downloadUrl = URL.createObjectURL(
        blob.slice(0, blob.size, "application/pdf"),
      );
      setDocumentData({ pdf, url: downloadUrl });
    }
    load().catch((e) => {
      if (active)
        setError(
          e.name === "PasswordException"
            ? "This PDF requires a password."
            : "The resume could not be loaded. Check your connection and try again.",
        );
    });
    return () => {
      active = false;
      controller.abort();
      task?.destroy().catch(() => {});
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [file, attempt]);
  async function fullscreen() {
    const modal = dialog.current;
    if (document.fullscreenElement === modal) {
      await document.exitFullscreen();
      return;
    }
    if (expanded) {
      setExpanded(false);
      return;
    }
    try {
      if (!modal.requestFullscreen) throw Error();
      await modal.requestFullscreen();
    } catch {
      setExpanded(true);
    }
  }
  const pdf = documentData?.pdf;
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={"resumeModal" + (expanded ? " expanded" : "")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) {
          const r = dialog.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="resumeBar">
        <div>
          <h2 id={titleId}>Resume preview</h2>
          {pdf && (
            <small>
              {pdf.numPages} {pdf.numPages === 1 ? "page" : "pages"}
            </small>
          )}
        </div>
        <button
          type="button"
          aria-label={expanded ? "Exit full screen" : "Full screen"}
          aria-pressed={expanded}
          onClick={fullscreen}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </button>
        <button
          type="button"
          autoFocus
          aria-label="Close preview"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      <div className="resumeTools">
        <div role="group" aria-label="Zoom controls">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={!pdf || zoom <= 50}
            onClick={() => setZoom((v) => v - 25)}
          >
            <Minus />
          </button>
          <button
            type="button"
            aria-label="Reset zoom to fit width"
            disabled={!pdf}
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={!pdf || zoom >= 250}
            onClick={() => setZoom((v) => v + 25)}
          >
            <Plus />
          </button>
        </div>
        {documentData && (
          <PublicLink
            className="btn"
            href={documentData.url}
            download="Resume.pdf"
          >
            <Download />
            Download PDF
          </PublicLink>
        )}
      </div>
      <div
        ref={scroll}
        className="resumeScroll"
        role="region"
        aria-label="Resume pages"
        tabIndex={0}
      >
        {error ? (
          <div className="readerState" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                setError("");
                setDocumentData(null);
                retry((n) => n + 1);
              }}
            >
              Try again
            </button>{" "}
            <PublicLink href={file} target="_blank" rel="noreferrer">
              Open original file
            </PublicLink>
          </div>
        ) : !pdf ? (
          <div className="readerState" role="status">
            Loading resume…
          </div>
        ) : (
          Array.from({ length: pdf.numPages }, (_, i) => (
            <PdfPage
              key={i}
              number={i + 1}
              pdf={pdf}
              width={Math.round((available * zoom) / 100)}
              scrollRoot={scroll}
              onFailure={setError}
            />
          ))
        )}
      </div>
    </dialog>,
    document.body,
  );
}
