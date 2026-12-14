/**
 * Local ATS and job-match scoring.
 *
 * This module deliberately has no network dependency. Scores are generated from
 * an explainable rubric so a resume can be analysed even when no LLM provider is
 * configured or available.
 */

export interface LocalResumeAnalysis {
  atsScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingSections: string[];
  suggestions: string[];
}

export interface LocalJobMatchAnalysis {
  atsScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  strengths: string[];
  suggestions: string[];
}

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
  { name: "REST APIs", aliases: ["rest api", "rest apis", "restful", "restful api", "restful apis"] },
  { name: "GraphQL", aliases: ["graphql"] },
  { name: "CI/CD", aliases: ["ci/cd", "continuous integration", "continuous deployment"] },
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
  { name: "Agile", aliases: ["agile", "scrum"] },
];

const SECTION_RULES = [
  { label: "Contact details", patterns: ["email", "phone", "linkedin", "contact"] },
  { label: "Professional summary", patterns: ["summary", "profile", "objective", "about me"] },
  { label: "Technical skills", patterns: ["skills", "technical skills", "technologies", "toolbox"] },
  { label: "Experience", patterns: ["experience", "employment", "work history", "internship"] },
  { label: "Projects", patterns: ["projects", "project experience", "personal projects"] },
  { label: "Education", patterns: ["education", "academic background", "qualification"] },
  { label: "Certifications", patterns: ["certifications", "certificates", "licenses"] },
] as const;

const ACTION_VERBS = [
  "achieved", "automated", "built", "collaborated", "created", "delivered",
  "designed", "developed", "engineered", "improved", "implemented", "increased",
  "launched", "led", "maintained", "optimized", "reduced", "resolved", "streamlined",
  "tested", "trained",
];

const KEYWORD_STOP_WORDS = new Set([
  "about", "across", "ability", "above", "along", "also", "and", "applicant", "are",
  "at", "based", "been", "business", "candidate", "company", "collaboration", "communication",
  "create", "data", "degree", "deliver", "demonstrated", "development", "experience", "for",
  "from", "have", "ideal", "including", "into", "join", "knowledge", "looking", "management",
  "must", "needs", "our", "preferred", "proven", "required", "responsibilities", "role", "skills", "strong",
  "team", "teams", "the", "their", "this", "through", "using", "with", "work", "working", "year",
  "years", "your", "you", "will", "building",
]);

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_PATTERN = /(?:\+?\d[\d\s().-]{7,}\d)/;
const LINK_PATTERN = /(?:linkedin\.com|github\.com|portfolio|behance\.net)/i;
const METRIC_PATTERN = /\b\d+(?:\.\d+)?(?:%|\+|x\b|\s*(?:users|clients|requests|ms|seconds|minutes|hours|days|months|records|files|tests|projects|features|team members)\b)/gi;
const HAS_METRIC_PATTERN = /\b\d+(?:\.\d+)?(?:%|\+|x\b|\s*(?:users|clients|requests|ms|seconds|minutes|hours|days|months|records|files|tests|projects|features|team members)\b)/i;

function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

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
  const expression = new RegExp(`(^|[^a-z0-9+#.])${escapeRegExp(phrase)}(?=$|[^a-z0-9+#.])`, "i");
  return expression.test(text);
}

// Scan each posting once, preserving overlaps such as "postgresql" (SQL and PostgreSQL).
const skillAliases = new RegExp(
  "(?:^|[^a-z0-9+#.])(?=(" + SKILLS.flatMap(skill => skill.aliases)
    .sort((a, b) => b.length - a.length).map(escapeRegExp).join("|") + ")(?=$|[^a-z0-9+#.]))", "g",
);

export function findSkills(text: string) {
  const aliases = new Set(Array.from(normalise(text).matchAll(skillAliases), match => match[1]));
  return SKILLS.filter(skill => skill.aliases.some(alias => aliases.has(alias))).map(skill => skill.name);
}

function sectionPresent(text: string, patterns: readonly string[]) {
  const content = normalise(text);
  return patterns.some((pattern) => hasPhrase(content, pattern));
}

function countMatches(text: string, pattern: RegExp) {
  return Array.from(text.matchAll(pattern)).length;
}

function unique<T>(values: T[]) {
  return [...new Set(values)];
}

export function extractKeywords(text: string, excluded: string[] = []) {
  const excludedTerms = new Set(excluded.map((term) => term.toLowerCase()));
  const counts = new Map<string, number>();

  for (const rawToken of normalise(text).split(/[^a-z0-9+#.]+/)) {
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

function limit(values: string[], max = 5) {
  return unique(values).slice(0, max);
}

export function analyzeResumeLocally(resumeText: string): LocalResumeAnalysis {
  const source = resumeText.trim();
  const content = normalise(source);
  const words = source.match(/[A-Za-z][A-Za-z+#.-]*/g) ?? [];
  const skills = findSkills(source);
  const hasEmail = EMAIL_PATTERN.test(source);
  const hasPhone = PHONE_PATTERN.test(source);
  const hasLink = LINK_PATTERN.test(source);
  const sections = new Map(
    SECTION_RULES.map((rule) => [rule.label, sectionPresent(source, rule.patterns)]),
  );
  sections.set("Contact details", hasEmail || hasPhone || hasLink);
  const metrics = countMatches(source, METRIC_PATTERN);
  const actionVerbs = ACTION_VERBS.filter((verb) => hasPhrase(content, verb)).length;
  const projectEvidence = sections.get("Projects") || /(?:github|deployed|repository|application|dashboard|api)/i.test(source);
  const experienceEvidence = sections.get("Experience") || /(?:intern|freelance|volunteer|trainee)/i.test(source);
  const hasEducation = sections.get("Education") || /(?:bachelor|master|diploma|university|college)/i.test(source);
  const hasSummary = sections.get("Professional summary") ?? false;
  const hasSkillsSection = sections.get("Technical skills") ?? false;
  const hasCertifications = sections.get("Certifications") ?? false;
  const lines = source.split(/\n+/).filter((line) => line.trim().length > 0);
  const bulletLikeLines = lines.filter((line) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(line)).length;

  if (words.length < 40) {
    return {
      atsScore: 0,
      summary: "We could not extract enough readable resume text to score it. Use a text-based PDF instead of a scanned image and upload it again.",
      strengths: [],
      weaknesses: ["The uploaded PDF does not contain enough selectable text for an ATS to parse reliably."],
      missingSections: ["Readable resume content"],
      suggestions: ["Export your resume as a text-based PDF, then upload the new file for a reliable ATS check."],
    };
  }

  const contactScore = (hasEmail ? 3 : 0) + (hasPhone ? 2 : 0) + (hasLink ? 3 : 0);
  const structureScore =
    (hasSummary ? 3 : 0) +
    (hasSkillsSection ? 4 : 0) +
    (experienceEvidence ? 4 : 0) +
    (projectEvidence ? 4 : 0) +
    (hasEducation ? 3 : 0) +
    (hasCertifications ? 2 : 0) +
    (sections.get("Contact details") ? 2 : 0);
  const technicalScore = Math.min(18, skills.length * 2.25);
  const evidenceScore =
    (projectEvidence ? 4 : 0) +
    (experienceEvidence ? 4 : 0) +
    Math.min(7, metrics * 1.5) +
    Math.min(5, actionVerbs) +
    (hasLink ? 2 : 0) +
    (hasCertifications ? 2 : 0);
  const lengthScore = words.length >= 250 && words.length <= 950 ? 6 : words.length >= 160 ? 3 : 0;
  const readabilityScore =
    lengthScore +
    Math.min(4, bulletLikeLines / 2) +
    Math.min(4, [...sections.values()].filter(Boolean).length / 1.5) +
    (words.length <= 1200 ? 4 : 1);
  const alignmentScore =
    (hasSummary ? 2 : 0) +
    (skills.length >= 5 ? 3 : skills.length >= 3 ? 2 : 1) +
    (projectEvidence || experienceEvidence ? 3 : 0) +
    (hasEducation ? 2 : 0);
  const atsScore = clamp(contactScore + structureScore + technicalScore + evidenceScore + readabilityScore + alignmentScore);

  const missingSections = SECTION_RULES.filter((rule) => !sections.get(rule.label)).map((rule) => rule.label);
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const suggestions: string[] = [];

  if (contactScore >= 5) strengths.push("Your contact details are easy for an ATS to locate.");
  else {
    weaknesses.push("Contact details are incomplete or hard to detect.");
    suggestions.push("Place a plain-text email address, phone number, and one professional link in the header.");
  }

  if (hasSkillsSection && skills.length >= 4) {
    strengths.push(`A dedicated skills section surfaces ${skills.length} recognised technical tools.`);
  } else {
    weaknesses.push("Technical skills are not grouped clearly enough for a fast keyword scan.");
    suggestions.push("Add a focused Technical Skills section with tools you have actually used, grouped by category.");
  }

  if (projectEvidence) strengths.push("Project evidence gives recruiters something concrete to evaluate.");
  else {
    weaknesses.push("There is little visible project or practical-work evidence.");
    suggestions.push("Add one or two relevant projects with your contribution, stack, and outcome—only work you have completed.");
  }

  if (experienceEvidence) strengths.push("Relevant work, internship, or practical experience is present.");
  else {
    weaknesses.push("Relevant experience is not clearly labelled.");
    suggestions.push("If you have internships, freelance work, volunteering, or campus leadership, label it clearly with dates and outcomes.");
  }

  if (metrics >= 2) strengths.push("Measurable outcomes make several achievements more credible.");
  else {
    weaknesses.push("Most accomplishments lack measurable impact.");
    suggestions.push("Rewrite real achievements with specific results such as performance changes, scale, accuracy, or time saved where you can verify them.");
  }

  if (!hasSummary) {
    suggestions.push("Add a two-to-three line professional summary tailored to the role you are pursuing.");
  }

  if (!hasEducation) {
    suggestions.push("Add an Education section with your degree, institution, and expected or completed graduation date.");
  }

  if (words.length > 1200) {
    weaknesses.push("The resume is text-heavy, which can hide the strongest evidence.");
    suggestions.push("Condense older or less relevant bullets so the strongest evidence fits comfortably in one or two pages.");
  }

  const scoreLabel = atsScore >= 80 ? "strong" : atsScore >= 60 ? "promising" : "developing";
  const summary = `This is a ${scoreLabel} local ATS score based on readable structure, ${skills.length} recognised skills, and evidence in the document. The score is calculated on the server without sending your resume to an LLM.`;

  return {
    atsScore,
    summary,
    strengths: limit(strengths),
    weaknesses: limit(weaknesses),
    missingSections,
    suggestions: limit(suggestions),
  };
}

export function analyzeJobMatchLocally(resumeText: string, jobDescription: string): LocalJobMatchAnalysis {
  const desiredSkills = findSkills(jobDescription);
  const resumeSkills = findSkills(resumeText);
  const matchedSkills = desiredSkills.filter((skill) => resumeSkills.includes(skill));
  const missingSkills = desiredSkills.filter((skill) => !resumeSkills.includes(skill));
  const roleKeywords = extractKeywords(jobDescription, [...desiredSkills, ...resumeSkills]);
  const matchedKeywords = roleKeywords.filter((keyword) => hasPhrase(normalise(resumeText), keyword));
  const missingKeywords = roleKeywords.filter((keyword) => !hasPhrase(normalise(resumeText), keyword));
  const skillCoverage = desiredSkills.length ? matchedSkills.length / desiredSkills.length : 0.5;
  const keywordCoverage = roleKeywords.length ? matchedKeywords.length / roleKeywords.length : skillCoverage;
  const evidence =
    (/(?:projects?|portfolio|github|deployed)/i.test(resumeText) ? 0.35 : 0) +
    (/(?:experience|intern|employment|freelance)/i.test(resumeText) ? 0.35 : 0) +
    (HAS_METRIC_PATTERN.test(resumeText) ? 0.3 : 0);
  const atsScore = clamp(skillCoverage * 60 + keywordCoverage * 25 + evidence * 15);

  const strengths = [
    matchedSkills.length
      ? `Your resume directly matches ${matchedSkills.length} named role skill${matchedSkills.length === 1 ? "" : "s"}.`
      : "The scan found limited direct overlap with the role's named tools.",
    matchedKeywords.length
      ? `${matchedKeywords.length} role-specific keyword${matchedKeywords.length === 1 ? " is" : "s are"} already represented in the resume.`
      : "Role-specific terminology is largely absent from the resume text.",
  ];

  const suggestions: string[] = [];
  if (missingSkills.length) {
    suggestions.push(`Prioritise learning or demonstrating ${missingSkills.slice(0, 3).join(", ")} before adding those terms to your resume.`);
  }
  if (missingKeywords.length) {
    suggestions.push(`Where truthful, reflect relevant work using the role's language: ${missingKeywords.slice(0, 4).join(", ")}.`);
  }
  if (evidence < 0.7) {
    suggestions.push("Connect relevant skills to projects or experience bullets with concrete outcomes so the match is supported by evidence.");
  }
  if (!suggestions.length) {
    suggestions.push("Keep your project and experience bullets specific to the responsibilities of this role before applying.");
  }

  return {
    atsScore,
    matchedSkills,
    missingSkills,
    matchedKeywords,
    missingKeywords,
    strengths: limit(strengths),
    suggestions: limit(suggestions),
  };
}
