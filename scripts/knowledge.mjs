import { readFile, writeFile, mkdir } from "node:fs/promises";
import vm from "node:vm";
import { createHash } from "node:crypto";
const root = new URL("../", import.meta.url);
const load = async (p) => readFile(new URL(p, root), "utf8");
const c = { window: {} };
vm.createContext(c);
vm.runInContext(await load("content.js"), c);
const data = c.window.portfolioContent,
  html = await load("portfolio.html"),
  outside = await load("outside.html");
const text = (s) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&#215;/g, "?")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
const sources = {
  aim: { title: "Meet AIM", url: "/index.html#chat-heading" },
  profile: { title: "About Akshay", url: "/portfolio.html#about" },
  experience: {
    title: "Professional experience",
    url: "/portfolio.html#experience",
  },
  skills: { title: "Technical skills", url: "/portfolio.html#expertise" },
  education: { title: "Education", url: "/portfolio.html#education" },
  projects: { title: "Projects", url: "/portfolio.html#projects" },
  publications: {
    title: "Peer-reviewed publications",
    url: "/portfolio.html#publications",
  },
  interests: { title: "Out of office", url: "/outside.html" },
  contact: { title: "Contact Akshay", url: "/portfolio.html#contact" },
};
function thirdPerson(s) {
  return s
    .replace(/\bI.m Akshay, an\b/g, "Akshay is an")
    .replace(/\bI.m interested\b/g, "He is interested")
    .replace(/\bI build\b/g, "He builds")
    .replace(/\bI hold\b/g, "He holds")
    .replace(/\bI care\b/g, "He cares")
    .replace(/\bMy work\b/g, "His work")
    .replace(/\bI also\b/g, "He also")
    .replace(
      /\bI (identified|owned|designed|supported|worked|integrated|analyzed)\b/g,
      (_, v) => "Akshay " + v,
    );
}
const records = [];
function add(id, category, title, summary, tags = [], sourceIds = [category]) {
  records.push({
    id,
    category,
    title,
    summary: thirdPerson(summary),
    tags,
    sourceIds,
    visibility: "public",
    approved: true,
    lastReviewed: "2026-12-11",
  });
}
add(
  "aim",
  "aim",
  "AIM: Akshay's Intelligent Mirror",
  "AIM stands for Akshay's Intelligent Mirror. AIM is Akshay Vijay Khanna's AI portfolio assistant, helping visitors explore his experience, technical skills, projects, education and interests. It is an assistant, not Akshay himself.",
  ["AIM", "acronym", "assistant", "chat"],
  ["aim"],
);
add(
  "coffee",
  "interests",
  "Akshay's morning coffee",
  "Akshay likes to start his day with strong black coffee.",
  ["coffee", "morning", "day", "routine", "black coffee"],
  ["interests"],
);
const about = html.split('id="about"')[1].split("</section>")[0];
add(
  "profile",
  "profile",
  "Akshay Vijay Khanna",
  [...about.matchAll(/<p class="hero-description">(.*?)<\/p>/gs)]
    .map((m) => text(m[1]))
    .join("\n\n"),
  ["about", "software engineer", "AI", "ML", "Deutsche Bank", "NC State"],
);
const experience = html.split('id="experience"')[1].split('id="expertise"')[0];
for (const [i, m] of [
  ...experience.matchAll(
    /<article class="timeline-entry"[^>]*>(.*?)<\/article>/gs,
  ),
].entries()) {
  const title = text(m[1].match(/<h3>(.*?)<\/h3>/s)?.[1] || "Experience");
  add(
    `experience-${i + 1}`,
    "experience",
    title,
    text(m[1].replace(/<div class="related-cases".*?<\/div>/gs, "")),
    [title, "experience", "work"],
  );
}
for (const [id, item] of Object.entries(data.cases))
  add(
    `case-${id}`,
    "experience",
    item.title,
    [
      item.context,
      item.problem,
      item.approach,
      item.governance,
      item.outcome,
      ...item.metrics.map((x) => x.join(" ")),
    ].join("\n"),
    [
      ...item.stack,
      ...(id === "knowledge"
        ? ["rag", "retrieval", "production", "cloud", "kubernetes"]
        : id === "agents"
          ? ["agents", "agentic", "workflows", "mcp"]
          : ["evaluation", "coding", "llm", "observability"]),
    ],
  );
for (const [category, title, items] of data.skills)
  add(
    `skills-${category}-${records.length}`,
    "skills",
    title,
    items.join(", "),
    items,
  );
for (const [i, m] of [
  ...html.matchAll(
    /<article class="education-tile project-card">(.*?)<\/article>/gs,
  ),
].entries())
  add(
    `education-${i + 1}`,
    "education",
    text(m[1].match(/<h3>(.*?)<\/h3>/s)[1]),
    text(m[1].replace(/<button.*?<\/button>/gs, "")),
    ["degree", "university", "masters", "education"],
  );
for (const p of data.projects) {
  const id = `project-${p.id}`;
  sources[id] = { title: p.title, url: `/portfolio.html#${id}` };
  add(id, "projects", p.title, `${p.kind}. ${p.description}`, p.stack, [id]);
}
for (const [i, p] of data.publications.entries())
  add(
    `publication-${i + 1}`,
    "publications",
    p.title,
    `${p.venue}, ${p.year}.`,
    ["paper", "publication", "research", p.title],
  );
add(
  "interests",
  "interests",
  "Out of office",
  text(outside.match(/<div class="journal-intro">(.*?)<\/div>/s)[1]),
  [
    "triathlon",
    "running",
    "swim",
    "cycle",
    "gym",
    "skydive",
    "mountains",
    "travel",
  ],
);
add(
  "contact",
  "contact",
  "Contact Akshay",
  "Email Akshay at akshayvijaykhanna@gmail.com. LinkedIn: Akshay Vijay Khanna. GitHub: aksensi.",
  ["email", "contact", "linkedin", "github"],
);
const faq = [];
function answer(id, question, aliases, answer, ids, topic) {
  faq.push({ id, question, aliases, answer, recordIds: ids, topic });
}
answer(
  "about",
  "Tell me about Akshay.",
  [
    "Who is Akshay?",
    "Who is Akshay Khanna?",
    "Tell me about yourself",
    "Tell me about Akshay",
    "Summarize his background",
  ],
  "Akshay is an AI/ML software engineer with 2+ years of experience, currently at Deutsche Bank. His work includes enterprise RAG platforms, reusable agent workflows and evaluation pipelines for AI coding tools. He holds a master\u2019s in Electrical Engineering from NC State, focused on machine learning and computer vision.",
  ["profile"],
  "profile",
);
answer(
  "current",
  "What does Akshay currently do?",
  ["Where does he work?", "What does he do?", "What is his current role?"],
  "Akshay is a Software Engineer, AI/ML at Deutsche Bank, where he builds enterprise RAG platforms, reusable agent workflows and evaluation pipelines for AI coding tools.",
  ["experience-1"],
  "experience-1",
);
answer(
  "ai",
  "Explore his AI engineering experience.",
  [
    "What is his experience with generative AI?",
    "What is his AI engineering background?",
    "What production AI systems has he built?",
  ],
  "At Deutsche Bank, Akshay independently architected and deployed Knowledge Store, an enterprise RAG platform, in five weeks. He also created 25+ reusable agent workflows and designed 10+ evaluation pipelines for coding assistants used by 16,000+ people.",
  ["experience-1"],
  "case-knowledge",
);
answer(
  "rag",
  "How has Akshay used RAG in production?",
  [
    "Has he built production RAG applications?",
    "Tell me about Knowledge Store",
    "What is Knowledge Store?",
    "What is his RAG experience?",
  ],
  "Akshay built Knowledge Store at Deutsche Bank and delivered it on GKE in five weeks. It combines incremental ingestion, PostgreSQL and pgvector hybrid retrieval, Reciprocal Rank Fusion, Redis caching and citation-backed responses. Access controls, jailbreak detection and PII redaction support its governance.",
  ["case-knowledge"],
  "case-knowledge",
);
answer(
  "agents",
  "What agent workflows has Akshay built?",
  [
    "Tell me about his agent workflows",
    "What is his experience with multi-agent systems?",
  ],
  "Akshay designed 25+ governed, reusable AI skills using MCP, hybrid RAG, REST APIs and human oversight for enterprise SDLC workflows. His work connects retrieval, tools and human oversight to practical enterprise tasks.",
  ["case-agents"],
  "case-agents",
);
answer(
  "evaluation",
  "What AI evaluation systems has he worked on?",
  ["Tell me about AI evaluation", "How does he evaluate AI?"],
  "Akshay designed 10+ LLM-as-a-Judge and deterministic evaluation pipelines for coding assistants, with multi-turn regression testing and BDD workflows. Evaluations cover injection attacks, context fidelity and code correctness; Grafana tracks safety and performance metrics.",
  ["case-evaluation"],
  "case-evaluation",
);
answer(
  "cloud",
  "Has Akshay deployed applications on Kubernetes?",
  [
    "Does he have experience deploying applications on Kubernetes?",
    "How has Akshay used Kubernetes?",
    "What is his GCP experience?",
  ],
  "Akshay deployed Knowledge Store on Google Kubernetes Engine using Docker, Helm release management and automated CI/CD. Its ingestion pipeline uses Google Cloud Storage staging.",
  ["case-knowledge"],
  "case-knowledge",
);
answer(
  "skills",
  "What is his technical expertise?",
  [
    "What are his technical skills?",
    "What technologies does he specialize in?",
    "What technologies does he work with?",
    "What skills does Akshay have?",
  ],
  "His portfolio spans Python, SQL, Java and JavaScript; RAG, agent workflows and LLM evaluation; PostgreSQL, pgvector and Redis; and GCP, Docker, Kubernetes and observability. You can explore the Skills section for his broader background in data, machine learning and computer vision.",
  [
    "profile",
    ...records
      .filter((x) => x.category === "skills")
      .slice(0, 4)
      .map((x) => x.id),
  ],
  "skills",
);
answer(
  "languages",
  "What programming languages does Akshay know?",
  ["Which languages does he use?"],
  "The portfolio lists Python, SQL, Java, JavaScript and MATLAB.",
  ["" + records.find((x) => x.title === "Languages").id],
  "skills",
);
answer(
  "projects",
  "Show me his most interesting projects.",
  [
    "What projects has he worked on?",
    "Show me his projects",
    "What are his projects?",
  ],
  "Projects include a GPT-style language model from scratch, passenger detection with YOLOv5, model compression for edge devices, generative-network pruning, self-supervised image representations and terrain identification from wearable sensors. Academic and personal work is labeled separately from employment.",
  ["project-gpt", "project-passengers", "project-edge"],
  "projects",
);
answer(
  "degree",
  "What is his educational background?",
  ["Where did he study?", "What is his education?"],
  "Akshay holds a Master of Science in Electrical Engineering from North Carolina State University (2022-2024), with a Machine Learning concentration. He completed a Bachelor of Engineering in Electronics and Telecommunication Engineering at the University of Mumbai (2018-2022).",
  ["education-1", "education-2"],
  "education",
);
answer(
  "research",
  "Does Akshay have research experience?",
  ["Explore his research experience", "Tell me about his robotics research"],
  "His NC State graduate work includes autonomous robot navigation and point-cloud processing with ROS 2, LiDAR, RealSense and Open3D. A separate graduate engineering project integrated visual SLAM and navigation using RTAB MAP, a ZED camera, Jetson Nano and ROS.",
  ["experience-3", "experience-4"],
  "experience-3",
);
answer(
  "papers",
  "Has he published research papers?",
  ["What are his publications?", "Tell me about his publications"],
  "The portfolio lists four peer-reviewed conference publications from 2021, on retinal disorder classification, English speech classification, crop recommendation and rainfall prediction. The Publications section contains the paper references.",
  ["publication-1", "publication-2", "publication-3", "publication-4"],
  "publications",
);
answer(
  "interests",
  "What does he do outside of work?",
  [
    "What are his hobbies?",
    "What are his interests?",
    "Tell me about his hobbies",
  ],
  "Outside of work, Akshay is training for triathlons and marathons. He enjoys endurance training, spending time in the mountains, and traveling. His day always starts with a strong black coffee.",
  ["interests"],
  "interests",
);
answer(
  "contact",
  "How can I contact him?",
  [
    "How do I contact Akshay?",
    "What is his email?",
    "How can I contact Akshay?",
  ],
  "You can email Akshay at akshayvijaykhanna@gmail.com. His portfolio also links to LinkedIn and GitHub. This assistant does not send messages to him.",
  ["contact"],
  "contact",
);
answer(
  "waters",
  "What did Akshay do at Waters Corporation?",
  ["Tell me about his Waters internship"],
  "As a Data Science Intern at Waters in June-August 2023, Akshay worked on Python pipelines for scientific imaging and mass-spectrometry data exploration, compared dimensionality reduction and clustering methods, and built Streamlit dashboards.",
  ["experience-2"],
  "experience-2",
);
answer(
  "ownership",
  "What did Akshay own on Knowledge Store?",
  ["What was his role on Knowledge Store?"],
  "Akshay identified the knowledge-discovery gap and independently architected and developed Knowledge Store, owning delivery from ideation through deployment. His work covered ingestion, retrieval, APIs, caching, access controls and cloud delivery.",
  ["case-knowledge"],
  "case-knowledge",
);
answer(
  "reliability",
  "How has Akshay handled AI reliability?",
  ["What controls did he build for AI?"],
  "His documented work includes permission-aware retrieval, jailbreak detection and PII redaction for Knowledge Store, plus deterministic and LLM-based evaluations of coding-assistant behavior. These are engineering controls, not a guarantee that every AI response is correct.",
  ["case-knowledge", "case-evaluation"],
  "case-evaluation",
);
answer(
  "role",
  "Which experience is relevant to an Applied AI Engineer role?",
  [
    "Would Akshay be a good fit for an Applied AI Engineer position?",
    "Which of his projects are relevant to an Applied AI Engineer position?",
  ],
  "Relevant evidence includes his production RAG platform, governed agent workflows, AI evaluation pipelines and GCP/Kubernetes deployment experience. These align with applied AI engineering responsibilities; suitability depends on the role and interview assessment.",
  ["case-knowledge", "case-agents", "case-evaluation"],
  "experience-1",
);
answer(
  "overview",
  "Summarize his professional experience in five points.",
  ["Summarize his professional experience", "What is his past experience?"],
  "Akshay's experience spans enterprise AI, scientific imaging, analytics and software delivery. At Deutsche Bank, he builds RAG platforms, agent workflows and evaluation systems for AI coding tools. Before that, he worked on scientific imaging and data exploration at Waters Corporation, battery-swapping analytics at Sun Mobility, and software delivery and chatbot development at Innoveo. His graduate work at NC State adds experience in computer vision and autonomous navigation.",
  [
    "experience-1",
    "experience-2",
    "experience-3",
    "experience-4",
    "experience-5",
    "experience-6",
  ],
  "experience-1",
);
answer(
  "opportunities",
  "What kind of opportunities is he looking for?",
  [],
  "Akshay is interested in applied AI engineering problems that combine model quality, reliable software and practical use. His experience is relevant to AI/ML software engineering, RAG, agent workflows and AI evaluation. He is especially interested in building reliable AI systems that solve practical problems and make work easier for the people using them.",
  ["profile", "experience-1"],
  "profile",
);
answer(
  "aim",
  "What is AIM?",
  [
    "What does AIM stand for?",
    "Who is AIM?",
    "What is Akshay's Intelligent Mirror?",
  ],
  "AIM stands for **Akshay's Intelligent Mirror**. It's your guide to Akshay's experience, projects, technical skills and life outside work. Think of it as a way to get to know his work before starting a conversation with him.",
  ["aim"],
  "aim",
);
answer(
  "coffee",
  "What gets his day started?",
  [
    "What is the most important thing he starts his day with?",
    "How does he like his coffee?",
    "Does he like coffee?",
    "What is his morning essential?",
  ],
  "Coffee. Strong, black coffee. Before the first line of code, there's the first cup. Priorities, right?",
  ["coffee"],
  "interests",
);
const base = { version: "2026-12-11.1", sources, records, faq };
const bundle = {
  ...base,
  checksum: createHash("sha256").update(JSON.stringify(base)).digest("hex"),
};
for (const r of records) {
  if (
    !r.approved ||
    r.visibility !== "public" ||
    r.sourceIds.some((id) => !sources[id])
  )
    throw Error("Invalid knowledge record");
}
if (/\b(H1B|visa|award|GPA|salary|984.?286)\b/i.test(JSON.stringify(bundle)))
  throw Error("Private or excluded content in knowledge");
await mkdir(new URL("knowledge/", root), { recursive: true });
await writeFile(
  new URL("knowledge/bundle.json", root),
  JSON.stringify(bundle, null, 2) + "\n",
);
console.log(
  `Knowledge: ${records.length} public records, ${faq.length} curated answers, ${bundle.checksum.slice(0, 12)}`,
);
