const oldSections = [
  "about",
  "experience",
  "expertise",
  "skills",
  "education",
  "projects",
  "publications",
  "contact",
  "research",
];
const hash = location.hash.slice(1);
if (oldSections.includes(hash) || hash.startsWith("project-"))
  location.replace(
    "/portfolio.html#" + (hash === "skills" ? "expertise" : hash),
  );
