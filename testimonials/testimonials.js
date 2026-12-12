import {
  approvedTestimonials,
  initials,
  testimonialConfig as config,
  testimonialRows,
  previewText,
  mayAnimate,
} from "./core.js";
const section = document.querySelector("#recommendations");
if (section)
  init().catch(() => {
    section.hidden = true;
  });
async function init() {
  const response = await fetch("/testimonials/data.json");
  if (!response.ok) throw Error("Recommendations unavailable");
  const payload = await response.json();
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const demo = local && payload.preview === true;
  const items = approvedTestimonials(payload.items, { demo });
  if (!items.length) return;
  const byId = new Map(items.map((item) => [item.id, item]));
  const rowsHost = section.querySelector(".recommendation-rows");
  const pause = section.querySelector(".recommendation-pause");
  const browse = section.querySelector(".recommendation-browse");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const touch = matchMedia("(max-width: 760px), (pointer: coarse)");
  let manual = false,
    permanentlyPaused = !config.autoplay,
    offscreen = true,
    trigger,
    activeRow,
    rows = [],
    resizeFrame;
  const dialog = section.querySelector("dialog");
  const note = section.querySelector(".recommendation-demo");
  note.hidden = !demo;
  section.hidden = false;
  section.style.setProperty("--recommendation-lines", config.previewLines);
  const nav = document.querySelector("[data-recommendations-link]");
  if (nav) nav.hidden = false;
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function avatar(item) {
    const wrap = element("span", "recommendation-avatar", initials(item.name));
    wrap.setAttribute("aria-hidden", "true");
    if (item.profileImage) {
      const img = document.createElement("img");
      Object.assign(img, {
        src: item.profileImage,
        alt: "",
        width: 44,
        height: 44,
        loading: "lazy",
        decoding: "async",
      });
      img.addEventListener("error", () => img.remove(), { once: true });
      wrap.append(img);
    }
    return wrap;
  }
  function author(item) {
    const footer = element("div", "recommendation-author");
    footer.append(avatar(item));
    const details = element("div", "recommendation-author-details");
    details.append(
      element("p", "recommendation-name", item.name),
      element("p", "recommendation-designation", item.designation),
    );
    if (item.organization)
      details.append(
        element("p", "recommendation-organization", item.organization),
      );
    if (item.relationship)
      details.append(
        element("p", "recommendation-relationship", item.relationship),
      );
    footer.append(details);
    return footer;
  }
  function links(item) {
    const wrap = element("div", "recommendation-links");
    for (const [url, label] of [
      [item.linkedinUrl, "LinkedIn profile"],
      [item.recommendationUrl, "Original recommendation"],
    ])
      if (url) {
        const link = element("a", "", label);
        Object.assign(link, {
          href: url,
          target: "_blank",
          rel: "noopener noreferrer",
        });
        wrap.append(link);
      }
    return wrap;
  }
  function card(item) {
    const article = element("article", "recommendation-card");
    article.dataset.testimonial = item.id;
    if (item.mock)
      article.append(
        element("p", "recommendation-sample", "Sample testimonial"),
      );
    const quote = element("blockquote", "recommendation-quote");
    const preview = previewText(item.recommendation);
    quote.append(element("p", "", preview.text));
    article.append(quote);
    const more = element("button", "recommendation-more", "Read more");
    more.type = "button";
    more.dataset.read = item.id;
    more.dataset.shortened = String(preview.shortened);
    more.hidden = !preview.shortened;
    more.setAttribute("aria-haspopup", "dialog");
    more.setAttribute(
      "aria-label",
      "Read full recommendation from " + item.name,
    );
    article.append(more, author(item), links(item));
    return article;
  }
  function update() {
    pause.hidden =
      manual ||
      touch.matches ||
      reduced.matches ||
      items.length < config.minimumForMotion;
    pause.textContent = permanentlyPaused
      ? "Play recommendations"
      : "Pause recommendations";
    pause.setAttribute("aria-pressed", String(permanentlyPaused));
    browse.textContent = manual
      ? "Return to carousel"
      : "View all recommendations";
    for (const row of rows) {
      row.state.manual =
        manual || touch.matches || reduced.matches || !row.moving;
      row.state.permanent = permanentlyPaused;
      row.state.offscreen = offscreen;
      row.state.hidden = document.hidden;
      row.state.dialog = dialog.open;
      row.track.style.animationPlayState = mayAnimate(row.state)
        ? "running"
        : "paused";
    }
  }
  function measure() {
    for (const row of rows) {
      const width = row.group.getBoundingClientRect().width;
      row.period = width;
      row.moving =
        !manual &&
        !touch.matches &&
        !reduced.matches &&
        row.count >= config.minimumForMotion &&
        width >= row.viewport.clientWidth;
      row.viewport.classList.toggle("is-moving", row.moving);
      row.track.style.setProperty("--recommendation-distance", width + "px");
      row.track.style.setProperty(
        "--recommendation-duration",
        width /
          (row.reverse
            ? config.secondRowPixelsPerSecond
            : config.pixelsPerSecond) +
          "s",
      );
      for (const article of row.group.children) {
        const quote = article.querySelector(".recommendation-quote");
        const more = article.querySelector(".recommendation-more");
        more.hidden =
          more.dataset.shortened !== "true" &&
          quote.scrollHeight <= quote.clientHeight + 2;
      }
      row.copy?.remove();
      if (row.moving) {
        row.copy = row.group.cloneNode(true);
        row.copy.setAttribute("aria-hidden", "true");
        row.copy.classList.add("recommendation-copy");
        for (const node of row.copy.querySelectorAll("a, button"))
          node.tabIndex = -1;
        for (const img of row.copy.querySelectorAll("img"))
          img.addEventListener("error", () => img.remove(), { once: true });
        row.track.append(row.copy);
      }
    }
    update();
  }
  function move(row, pixels) {
    if (!row.moving) {
      row.viewport.scrollBy({
        left: pixels,
        behavior: reduced.matches ? "instant" : "smooth",
      });
      return;
    }
    row.state.interaction = true;
    update();
    const animation = row.track.getAnimations()[0];
    if (animation && row.period) {
      const duration = Number(animation.effect.getTiming().duration);
      const next =
        Number(animation.currentTime || 0) +
        (pixels / row.period) * duration * (row.reverse ? -1 : 1);
      animation.currentTime = ((next % duration) + duration) % duration;
    }
    clearTimeout(row.timer);
    row.timer = setTimeout(() => {
      row.state.interaction = false;
      update();
    }, config.interactionIdleMs);
  }
  function renderRows() {
    for (const row of rows) clearTimeout(row.timer);
    rows = [];
    rowsHost.replaceChildren();
    const groups = testimonialRows(
      items,
      manual || touch.matches || reduced.matches,
    );
    section.classList.toggle("recommendation-all", manual);
    groups.forEach((group, index) => {
      const viewport = element("div", "recommendation-viewport");
      viewport.tabIndex = 0;
      viewport.setAttribute("role", "region");
      viewport.setAttribute(
        "aria-label",
        `Recommendations row ${index + 1}. Use left and right arrow keys to browse.`,
      );
      const track = element("div", "recommendation-track");
      const sequence = element("div", "recommendation-group");
      for (const item of group) sequence.append(card(item));
      track.append(sequence);
      viewport.append(track);
      rowsHost.append(viewport);
      const row = {
        viewport,
        track,
        group: sequence,
        reverse: index % 2 === 1,
        count: group.length,
        state: { hover: false, focus: false, interaction: false },
        moving: false,
        period: 0,
      };
      viewport.classList.toggle("is-reverse", row.reverse);
      rows.push(row);
      viewport.addEventListener("mouseenter", () => {
        row.state.hover = true;
        update();
      });
      viewport.addEventListener("mouseleave", () => {
        row.state.hover = false;
        update();
      });
      viewport.addEventListener("focusin", () => {
        row.state.focus = true;
        update();
      });
      viewport.addEventListener("focusout", () => {
        queueMicrotask(() => {
          row.state.focus = viewport.contains(document.activeElement);
          update();
        });
      });
      viewport.addEventListener(
        "wheel",
        (event) => {
          if (row.moving && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
            event.preventDefault();
            move(row, event.deltaX);
          }
        },
        { passive: false },
      );
      viewport.addEventListener("keydown", (event) => {
        if (
          event.target !== viewport ||
          !["ArrowLeft", "ArrowRight"].includes(event.key)
        )
          return;
        event.preventDefault();
        move(row, (event.key === "ArrowRight" ? 1 : -1) * 350);
      });
    });
    requestAnimationFrame(measure);
  }
  pause.addEventListener("click", () => {
    permanentlyPaused = !permanentlyPaused;
    update();
  });
  browse.addEventListener("click", () => {
    manual = !manual;
    renderRows();
  });
  rowsHost.addEventListener("click", (event) => {
    const button = event.target.closest("[data-read]");
    if (!button) return;
    const item = byId.get(button.dataset.read);
    if (!item) return;
    trigger = button.closest(".recommendation-copy") ? browse : button;
    activeRow = rows.find((row) => row.viewport.contains(button));
    const content = dialog.querySelector(".recommendation-dialog-content");
    content.replaceChildren();
    content.append(
      element(
        "p",
        "recommendation-dialog-label",
        item.mock
          ? "Sample testimonial: local preview only"
          : "Professional recommendation",
      ),
    );
    const heading = element("h3", "", item.name);
    heading.id = "recommendation-dialog-title";
    content.append(heading, author(item));
    const quote = element("blockquote", "recommendation-full");
    for (const paragraph of item.recommendation.split(/\n\s*\n/))
      quote.append(element("p", "", paragraph));
    content.append(quote, links(item));
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add("dialog-open");
    update();
  });
  dialog
    .querySelector(".recommendation-close")
    .addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.classList.remove("dialog-open");
    trigger?.focus({ preventScroll: true });
    if (activeRow)
      activeRow.state.focus = activeRow.viewport.contains(
        document.activeElement,
      );
    update();
  });
  reduced.addEventListener("change", renderRows);
  touch.addEventListener("change", renderRows);
  document.addEventListener("visibilitychange", update);
  new IntersectionObserver(
    (entries) => {
      offscreen = !entries[0].isIntersecting;
      update();
    },
    { threshold: 0.01 },
  ).observe(section);
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(measure);
  }).observe(rowsHost);
  renderRows();
  if (location.hash === "#recommendations")
    requestAnimationFrame(() =>
      section.scrollIntoView({ block: "start", behavior: "instant" }),
    );
  document.fonts?.ready.then(() => requestAnimationFrame(measure));
}
