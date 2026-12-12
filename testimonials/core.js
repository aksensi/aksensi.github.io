export const testimonialConfig = Object.freeze({
  autoplay: true,
  minimumForMotion: 3,
  minimumForTwoRows: 6,
  pixelsPerSecond: 25,
  secondRowPixelsPerSecond: 22,
  previewLines: 5,
  previewCharacters: 360,
  interactionIdleMs: 1000,
});
export function safeLink(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function safeImage(value) {
  return typeof value === "string" &&
    /^\/assets\/testimonials\/[a-zA-Z0-9_-]+\.(webp|avif|png|jpg)$/i.test(value)
    ? value
    : null;
}
export function initials(name) {
  return String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
}
export function approvedTestimonials(items, { demo = false } = {}) {
  if (!Array.isArray(items)) throw Error("Testimonials must be an array");
  const seen = new Set();
  return items
    .flatMap((item) => {
      if (
        !item ||
        typeof item.id !== "string" ||
        !/^[a-z0-9-]+$/.test(item.id) ||
        seen.has(item.id)
      )
        throw Error("Invalid or duplicate testimonial ID");
      seen.add(item.id);
      const sample = item.mock === true;
      if (sample ? !demo : item.approved !== true) return [];
      for (const key of ["name", "designation", "recommendation"]) {
        if (typeof item[key] !== "string" || !item[key].trim())
          throw Error("Missing testimonial " + key);
      }
      return [
        {
          id: item.id,
          name: item.name,
          designation: item.designation,
          organization:
            typeof item.organization === "string" ? item.organization : "",
          relationship:
            typeof item.relationship === "string" ? item.relationship : "",
          recommendation: item.recommendation,
          date: /^\d{4}-\d{2}(?:-\d{2})?$/.test(item.date || "")
            ? item.date
            : "",
          approved: !sample,
          mock: sample,
          displayOrder: Number.isFinite(item.displayOrder)
            ? item.displayOrder
            : 100,
          profileImage: safeImage(item.profileImage),
          linkedinUrl: safeLink(item.linkedinUrl),
          recommendationUrl: safeLink(item.recommendationUrl),
        },
      ];
    })
    .sort(
      (a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id),
    );
}
export function testimonialRows(items, manual = false) {
  return !manual && items.length >= testimonialConfig.minimumForTwoRows
    ? [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)]
    : [items];
}
export function previewText(text, limit = testimonialConfig.previewCharacters) {
  if (text.length <= limit) return { text, shortened: false };
  const cut = text.lastIndexOf(" ", limit);
  return {
    text: text.slice(0, cut > limit / 2 ? cut : limit).trimEnd() + "...",
    shortened: true,
  };
}
export function mayAnimate(state) {
  return !Object.values(state).some(Boolean);
}
