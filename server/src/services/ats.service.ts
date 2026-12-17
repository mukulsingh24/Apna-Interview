/**
 * Local ATS and job-match scoring.
 *
 * This module deliberately has no network dependency. Scores are generated from
 * an explainable rubric so a resume can be analysed even when no LLM provider is
 * configured or available.
 */

type Skill = {
  name: string;
  aliases: string[];
};

const SKILLS: Skill[] = [
  { name: "JavaScript", aliases: ["javascript", "js"] },
  { name: "TypeScript", aliases: ["typescript", "ts"] },
  { name: "Python", aliases: ["python"] },
  { name: "Java", aliases: ["java"] },
  { name: "C++", aliases: ["c++"] },
  { name: "C#", aliases: ["c#", "c sharp"] },
  { name: "SQL", aliases: ["sql", "postgresql", "mysql", "sqlite"] },
  { name: "React", aliases: ["react", "react.js", "reactjs"] },
  { name: "Next.js", aliases: ["next.js", "nextjs"] },
  { name: "Node.js", aliases: ["node.js", "nodejs"] },
  { name: "Express", aliases: ["express", "express.js"] },
  { name: "Angular", aliases: ["angular"] },
  { name: "Vue", aliases: ["vue", "vue.js", "vuejs"] },
  { name: "HTML", aliases: ["html", "html5"] },
  { name: "CSS", aliases: ["css", "css3", "tailwind", "tailwind css"] },
  { name: "MongoDB", aliases: ["mongodb", "mongo db"] },
  { name: "PostgreSQL", aliases: ["postgresql", "postgres"] },
  { name: "Redis", aliases: ["redis"] },
  { name: "Prisma", aliases: ["prisma"] },
  { name: "Docker", aliases: ["docker", "containerization"] },
  { name: "Kubernetes", aliases: ["kubernetes", "k8s"] },
  { name: "AWS", aliases: ["aws", "amazon web services"] },
  { name: "GCP", aliases: ["gcp", "google cloud platform"] },
  { name: "Azure", aliases: ["azure", "microsoft azure"] },
  { name: "Git", aliases: ["git", "github", "gitlab"] },
  {
    name: "REST APIs",
    aliases: [
      "rest api",
      "rest apis",
      "restful",
      "restful api",
      "restful apis",
    ],
  },
  { name: "GraphQL", aliases: ["graphql"] },
  {
    name: "CI/CD",
    aliases: ["ci/cd", "continuous integration", "continuous deployment"],
  },
  { name: "Linux", aliases: ["linux", "unix"] },
  { name: "Figma", aliases: ["figma"] },
  { name: "TensorFlow", aliases: ["tensorflow"] },
  { name: "PyTorch", aliases: ["pytorch"] },
  { name: "Pandas", aliases: ["pandas"] },
  { name: "NumPy", aliases: ["numpy"] },
  { name: "Scikit-learn", aliases: ["scikit-learn", "sklearn"] },
  { name: "Machine Learning", aliases: ["machine learning", "ml model"] },
  { name: "Data Analysis", aliases: ["data analysis", "data analytics"] },
  { name: "Power BI", aliases: ["power bi", "powerbi"] },
  { name: "Tableau", aliases: ["tableau"] },
  { name: "Selenium", aliases: ["selenium"] },
  { name: "Jest", aliases: ["jest"] },
  ...[
    "Excel",
    "Salesforce",
    "SEO",
    "Copywriting",
    "Proofreading",
    "Video editing",
    "Motion graphics",
    "Color grading",
    "After Effects",
    "Photoshop",
    "Illustrator",
    "InDesign",
    "Canva",
    "Final Cut Pro",
    "DaVinci Resolve",
    "Blender",
    "WordPress",
    "Content writing",
    "Social media",
    "Digital marketing",
    "Storytelling",
    "Google Analytics",
    "HubSpot",
    "Recruiting",
    "AutoCAD",
    "MATLAB",
    "SolidWorks",
    "Spring Boot",
    "Django",
    "Flask",
    "FastAPI",
    "Rust",
    "Kotlin",
    "Swift",
    "Flutter",
    "React Native",
    "Jira",
    "Analytics",
    "Data structures",
    "Algorithms",
    "Testing",
    "Accounting",
    "Tally",
    "Logistics",
    "Customer support",
    "Project management",
    "Product management",
    "User research",
  ].map((name) => ({ name, aliases: [name.toLowerCase()] })),
  { name: "Premiere Pro", aliases: ["premiere pro", "adobe premiere"] },
  { name: "Go", aliases: ["golang", "go language"] },
  { name: "Agile", aliases: ["agile", "scrum"] },
];

const ACTION_VERBS = [
  "achieved",
  "automated",
  "built",
  "collaborated",
  "created",
  "delivered",
  "designed",
  "developed",
  "engineered",
  "improved",
  "implemented",
  "increased",
  "launched",
  "led",
  "maintained",
  "optimized",
  "reduced",
  "resolved",
  "streamlined",
  "tested",
  "trained",
  "wrote",
  "edited",
  "managed",
  "produced",
  "published",
  "analysed",
  "analyzed",
  "audited",
  "coordinated",
  "grew",
  "shipped",
  "cut",
  "scaled",
  "organized",
  "increased",
  "mentored",
];

const KEYWORD_STOP_WORDS = new Set([
  "about",
  "across",
  "ability",
  "above",
  "along",
  "also",
  "and",
  "applicant",
  "are",
  "at",
  "based",
  "been",
  "business",
  "candidate",
  "company",
  "collaboration",
  "communication",
  "create",
  "data",
  "degree",
  "deliver",
  "demonstrated",
  "development",
  "experience",
  "for",
  "from",
  "have",
  "ideal",
  "including",
  "into",
  "join",
  "knowledge",
  "looking",
  "management",
  "must",
  "needs",
  "our",
  "preferred",
  "proven",
  "required",
  "responsibilities",
  "role",
  "skills",
  "strong",
  "team",
  "teams",
  "the",
  "their",
  "this",
  "through",
  "using",
  "with",
  "work",
  "working",
  "year",
  "benefits",
  "apply",
  "opportunity",
  "employer",
  "equal",
  "employees",
  "employment",
  "applicants",
  "disability",
  "gender",
  "orientation",
  "insurance",
  "regardless",
  "race",
  "national",
  "religion",
  "sexual",
  "status",
  "veteran",
  "color",
  "origin",
  "compensation",
  "range",
  "salary",
  "position",
  "candidates",
  "qualifications",
  "description",
  "opportunities",
  "plus",
  "related",
  "minimum",
  "understanding",
  "excellent",
  "able",
  "such",
  "help",
  "support",
  "high",
  "that",
  "other",
  "more",
  "what",
  "where",
  "when",
  "they",
  "which",
  "well",
  "environment",
  "looking",
  "years",
  "your",
  "you",
  "will",
  "building",
]);

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
function normalise(text: string) {
  return text
    .replace(/[•●▪◦]/g, " ")
    .replace(/\r/g, "")
    .replace(/[\t ]+/g, " ")
    .toLowerCase();
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasPhrase(text: string, phrase: string) {
  const expression = new RegExp(
    `(^|[^a-z0-9+#])${escapeRegExp(phrase)}(?=$|[^a-z0-9+#])`,
    "i",
  );
  return expression.test(text);
}

// Scan each posting once, preserving overlaps such as "postgresql" (SQL and PostgreSQL).
const skillAliases = new RegExp(
  "(?:^|[^a-z0-9+#])(?=(" +
    SKILLS.flatMap((skill) => skill.aliases)
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join("|") +
    ")(?=$|[^a-z0-9+#]))",
  "g",
);

export function findSkills(text: string) {
  const aliases = new Set(
    Array.from(normalise(text).matchAll(skillAliases), (match) => match[1]),
  );
  return SKILLS.filter((skill) =>
    skill.aliases.some((alias) => aliases.has(alias)),
  ).map((skill) => skill.name);
}

export function extractKeywords(text: string, excluded: string[] = []) {
  const excludedTerms = new Set(excluded.map((term) => term.toLowerCase()));
  const counts = new Map<string, number>();

  for (const rawToken of normalise(text).split(/[^a-z0-9+#]+/)) {
    const token = rawToken.replace(/^[.#]+|[.#]+$/g, "");
    if (
      token.length < 4 ||
      token.length > 28 ||
      KEYWORD_STOP_WORDS.has(token) ||
      excludedTerms.has(token) ||
      /^\d/.test(token)
    ) {
      continue;
    }

    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .map(([keyword]) => keyword)
    .slice(0, 12);
}

const actionPattern = new RegExp(
  "\\b(?:" + ACTION_VERBS.join("|") + ")\\b",
  "i",
);
export class InvalidDocument extends Error {}

function checkResume(source: string) {
  const text = source.trim().replace(/\r\n?/g, "\n");
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const words = text.match(/\p{L}[\p{L}+#.-]*/gu) ?? [];
  const certificate =
    /\b(?:certificate of|this (?:is to )?certifies|certify that|proudly presented to|awarded to|has successfully completed|credential id|certificate id)\b/i;
  if (
    /^(?:certificate of|this (?:is to )?certifies|this is to certify that|proudly presented to)/i.test(
      text,
    ) ||
    (certificate.test(text.slice(0, 450)) &&
      !EMAIL_PATTERN.test(text.slice(0, 220)) &&
      !/^certifications?\s*[:\n]/im.test(text))
  )
    throw new InvalidDocument(
      "This looks like a certificate. Upload your complete resume with education, skills and projects or work history.",
    );
  if (
    words.length < 35 ||
    new Set(words.map((w) => w.toLowerCase())).size < 23 ||
    text.length > 100000
  )
    throw new InvalidDocument(
      "We couldn’t read enough distinct resume content. Export a complete, selectable-text PDF under 100,000 characters.",
    );
  const email = EMAIL_PATTERN.test(text);
  const phone = /(?:^|[^\d])(?:\+?\d[ ().-]*){10,14}\d?(?!\d)/.test(text);
  const link =
    /(?:linkedin\.com\/in\/|github\.com\/|behance\.net\/|portfolio\s*[:–-]?\s*https?:\/\/)\S+/i.test(
      text,
    );
  const heading = (names: string) =>
    new RegExp(
      "^(?:[•#|* \\t-]*)(?:" + names + ")(?:\\s*$|\\s*[:|–-]|\\s{2,})",
      "im",
    ).test(text);
  const education =
    heading(
      "education(?:al background)?|academics?|academic (?:history|background|qualifications?)|qualifications?",
    ) ||
    /\b(?:B\.?\s?Tech|B\.?E\. |bachelor|diploma|master(?:s)? of|BSc|MCA|BCA|MBA)\b/i.test(
      text,
    );
  const skills = heading(
    "(?:(?:key|core|professional|technical|relevant) )?skills(?: & tools)?|technologies|tools|competencies|tech stack",
  );
  const work = heading(
    "(?:(?:work|professional|relevant|industry|internship|employment) )?experience[s]?|employment(?: history)?|work history|internships?|volunteering",
  );
  const projects = heading(
    "(?:(?:academic|personal|key|selected|technical|relevant) )?projects?|project experience|portfolio",
  );
  const actions = lines.filter(
    (line) => line.split(/\s+/).length >= 5 && actionPattern.test(line),
  );
  const sections = [education, skills, work, projects].filter(Boolean).length;
  if (
    sections < 2 ||
    (!(phone || email || link) && sections < 3) ||
    (!work && !projects && !actions.length) ||
    (certificate.test(text.slice(0, 500)) &&
      !/^certifications?\s*[:\n]/im.test(text)) ||
    /^(?:dear (?:hiring|recruit)|job description|invoice|we are hiring)/im.test(
      text.slice(0, 250),
    )
  )
    throw new InvalidDocument(
      "We couldn’t identify a resume. Include contact details and clearly labelled sections such as Education, Skills, Projects or Experience. Certificates and job ads can’t be scored.",
    );
  return {
    text,
    words,
    lines,
    email,
    phone,
    link,
    education,
    skills,
    work,
    projects,
    actions,
  };
}

type Factor = {
  label: string;
  points: number;
  max: number;
  evidence: string;
  improve: string;
};
export function analyzeResumeLocally(source: string) {
  const {
    text,
    words,
    lines,
    email,
    phone,
    link,
    education,
    skills,
    work,
    projects,
    actions,
  } = checkResume(source);
  const tools = findSkills(text);
  const used = findSkills(actions.join("\n"));
  const metrics = actions.filter((l) =>
    /\b\d+(?:\.\d+)?\s*(?:%|x\b|\+?\s*(?:users|clients|requests|ms|seconds|minutes|hours|days|records|files|tests|tasks|videos|views|readers|articles|customers|students|people)\b)/i.test(
      l,
    ),
  );
  const bullets = lines.filter((l) =>
    /^([-*•●▪◦]|\d+[.)])\s*\S/.test(l),
  ).length;
  const fields = [
    email && "Email",
    phone && "Phone",
    link && "Professional link",
  ].filter(Boolean);
  const sections = {
    Education: education,
    Skills: skills,
    "Projects or experience": projects || work,
  };
  const missingSections = Object.entries(sections)
    .filter(([, ok]) => !ok)
    .map(([name]) => name);
  const factors: Factor[] = [
    {
      label: "Contact",
      points: (email ? 8 : 0) + (phone ? 5 : 0) + (link ? 2 : 0),
      max: 15,
      evidence: fields.join(" · ") || "No contact details detected",
      improve:
        "Include a plain-text email (8), phone (5) and a portfolio or professional link (2).",
    },
    {
      label: "Structure",
      points:
        (education ? 6 : 0) + (skills ? 6 : 0) + (work || projects ? 8 : 0),
      max: 20,
      evidence: [
        education && "Education",
        skills && "Skills",
        work && "Experience",
        projects && "Projects",
      ]
        .filter(Boolean)
        .join(" · "),
      improve:
        "Label Education (6), Skills (6) and Projects or Experience (8) on separate lines. A campus project counts.",
    },
    {
      label: "Skills in use",
      points: Math.min(10, tools.length * 2) + Math.min(10, used.length * 5),
      max: 20,
      evidence:
        (tools.join(", ") || "No recognised tools") +
        " · In action lines — " +
        (used.join(", ") || "none"),
      improve:
        "Each recognised skill earns 2 points up to 10. Show how you used two skills in action lines for 5 each.",
    },
    {
      label: "Contributions",
      points: Math.min(20, new Set(actions).size * 5),
      max: 20,
      evidence:
        new Set(actions).size +
        " distinct lines with an action verb and at least five words",
      improve:
        "Start each line with what you did, then name the task and result. Each distinct action line earns 5 points.",
    },
    {
      label: "Measurable impact",
      points: Math.min(15, new Set(metrics).size * 7.5),
      max: 15,
      evidence:
        new Set(metrics).size +
        " action lines with a measurable result or scale",
      improve:
        "Each measured action earns 7.5 points. Use real scale or change, such as users served, hours saved or views.",
    },
    {
      label: "Readability",
      points:
        (words.length >= 150 && words.length <= 1000 ? 5 : 0) +
        Math.min(5, bullets),
      max: 10,
      evidence: words.length + " words · " + bullets + " bullets",
      improve:
        "Aim for 150–1,000 words (5) and separate achievements into short bullets (1 each up to 5).",
    },
  ];
  const gaps = factors
    .filter((f) => f.points < f.max)
    .sort((a, b) => b.max - b.points - (a.max - a.points));
  return {
    examples: actions
      .filter((l) => !metrics.includes(l) && !EMAIL_PATTERN.test(l))
      .slice(0, 2)
      .map((l) => l.slice(0, 180)),
    atsScore: Math.round(factors.reduce((n, f) => n + f.points, 0)),
    factors,
    summary: gaps.length
      ? "Start with " +
        gaps[0].label.toLowerCase() +
        ". You have " +
        tools.length +
        " recognised skills and " +
        new Set(metrics).size +
        " measured contributions."
      : "All six checks are covered. Compare the resume against your target job next.",
    strengths: factors.filter((f) => f.points > 0).map((f) => f.evidence),
    weaknesses: gaps.map((f) => f.label),
    missingSections,
    suggestions: gaps.map((f) => f.improve),
  };
}

export function roleSignals(description: string) {
  const body = description
    .split(/\n+/)
    .filter(
      (s) =>
        !/^(?:we are an equal|equal (?:employment )?opportunity|we do not discriminate)/i.test(
          s.trim(),
        ),
    )
    .join("\n")
    .replace(
      /\b(?:no|without)\s+([\w+#.]+)\s+(?:experience\s+)?(?:required|needed)/gi,
      "",
    );
  const lines = body.split(/[\n.!?]+(?=\s|$)/).filter((l) => l.trim());
  const targeted = lines.filter(
    (l) =>
      /\b(require|must|experience|proficien|skill|know|familiar|ability|responsib|design|edit|build|create|maintain|develop|manage|write|own|test|support|deliver|collaborate|expert|work with|use|using|preferred|implement|produce|optimi|qualif)/i.test(
        l,
      ) || /^[•*-]/.test(l.trim()),
  );
  const text = targeted.length ? targeted.join("\n") : body;
  const skills = findSkills(body);
  const aliases = SKILLS.filter((s) => skills.includes(s.name)).flatMap((s) =>
    s.aliases.flatMap((a) => a.split(/[^a-z0-9+#]+/)),
  );
  return {
    skills,
    keywords: extractKeywords(text, [...skills, ...aliases]).slice(0, 8),
  };
}

// Both listing scores and saved comparisons use the same rounding and weights.
export function matchPoints(
  skillCount: number,
  termCount: number,
  matchedSkills: number,
  matchedTerms: number,
) {
  const skillMax = skillCount ? (termCount ? 80 : 100) : 0;
  const termMax = termCount ? 100 - skillMax : 0;
  const skillPoints = skillCount
    ? Math.round((skillMax * matchedSkills) / skillCount)
    : 0;
  const termPoints = termCount
    ? Math.round((termMax * matchedTerms) / termCount)
    : 0;
  return { skillMax, termMax, skillPoints, termPoints };
}
export function analyzeJobMatchLocally(
  resumeText: string,
  jobDescription: string,
) {
  checkResume(resumeText);
  const jd = jobDescription.trim();
  const { skills, keywords } = roleSignals(jd);
  if (
    jd === resumeText.trim() ||
    jd.split(/\s+/).length < 12 ||
    !/\b(?:responsib|require|seeking|hiring|qualif|experience|candidate|proficien|role|looking for|you will|you.ll|must|skills|ability|duties|knowledge of|familiar)/i.test(
      jd,
    ) ||
    /\b(?:certificate of|certify that|has successfully completed)\b/i.test(
      jd,
    ) ||
    (EMAIL_PATTERN.test(jd) &&
      /\n(?:projects|education|work experience)\s*[:\n]/i.test(jd)) ||
    (!skills.length && keywords.length < 3)
  )
    throw new InvalidDocument(
      "Paste the job responsibilities and required skills. A title, short keyword list or certificate isn’t enough to compare.",
    );
  const present = findSkills(resumeText);
  const matchedSkills = skills.filter((s) => present.includes(s));
  const missingSkills = skills.filter((s) => !present.includes(s));
  const matchedKeywords = keywords.filter((k) => hasPhrase(resumeText, k));
  const missingKeywords = keywords.filter((k) => !matchedKeywords.includes(k));
  const { skillMax, termMax, skillPoints, termPoints } = matchPoints(
    skills.length,
    keywords.length,
    matchedSkills.length,
    matchedKeywords.length,
  );
  const factors: Factor[] = [];
  function coverage(
    label: string,
    all: string[],
    found: string[],
    max: number,
    points: number,
    improve: string,
  ) {
    if (!all.length) return;
    factors.push({
      label,
      points,
      max,
      evidence:
        found.length +
        " of " +
        all.length +
        " found · " +
        (found.join(", ") || "No overlap"),
      improve,
    });
  }
  coverage(
    "Named skills",
    skills,
    matchedSkills,
    skillMax,
    skillPoints,
    "Demonstrate " +
      missingSkills.slice(0, 3).join(", ") +
      " in a project if you have used them. Otherwise treat them as learning goals.",
  );
  coverage(
    "Role terms",
    keywords,
    matchedKeywords,
    termMax,
    termPoints,
    "Review these terms in context — " +
      missingKeywords.slice(0, 4).join(", ") +
      ". Rephrase related work only when accurate.",
  );
  return {
    atsScore: factors.reduce((n, f) => n + f.points, 0),
    matchedSkills,
    missingSkills,
    matchedKeywords,
    missingKeywords,
    factors,
    strengths: factors.map((f) => f.evidence),
    suggestions: factors.filter((f) => f.points < f.max).map((f) => f.improve),
  };
}

// Keep the breakdown with the evidence in the existing JSON column. Old rows held only a list.
export function unpackReport<T extends { strengths: unknown }>(row: T) {
  const data = row.strengths;
  return data &&
    typeof data === "object" &&
    "factors" in data &&
    "items" in data
    ? { ...row, strengths: data.items, factors: data.factors }
    : row;
}
