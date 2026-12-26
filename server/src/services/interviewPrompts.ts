// Only attach attribution to prompts adapted here, never to model output.
type Source = { label: string; url: string };
type Company = {
  source: Source;
  personal: string;
  technical: string;
};

const companies = new Map<string, Company>([
  [
    "accenture",
    {
      source: {
        label: "Accenture interview guide",
        url: "https://www.accenture.com/my-en/blogs/blogs-careers/how-to-prepare-for-a-behavioral-interview",
      },
      personal:
        "Tell me about a time you had to learn a new skill quickly. How did you use it on a project?",
      technical:
        "Your team needs to replace a familiar tool. How would you test whether its replacement is ready for client work?",
    },
  ],
  [
    "amazon",
    {
      source: {
        label: "Amazon Leadership Principles",
        url: "https://www.amazon.jobs/content/en/our-workplace/leadership-principles",
      },
      personal:
        "When did you change your plan because of something a customer told you, and what happened?",
      technical:
        "Customer complaints have doubled, yet your dashboard looks normal. How would you uncover the cause?",
    },
  ],
  [
    "deloitte",
    {
      source: {
        label: "Deloitte interview guide",
        url: "https://www.deloitte.com/us/en/careers/join-deloitte/recruiting-tips/behavioral-interview-tips.html",
      },
      personal:
        "Walk me through a deadline you faced with key information missing. How did you decide what could wait?",
      technical:
        "A client needs results today, but part of the data is missing. How would you validate what you can deliver?",
    },
  ],
  [
    "ey",
    {
      source: {
        label: "EY interview guide",
        url: "https://www.ey.com/en_us/careers/interview-tips",
      },
      personal:
        "What attracted you to this role at EY, and which experience best shows what you could contribute?",
      technical:
        "Which method from a previous project would transfer to this role at EY, and how would you verify it still works?",
    },
  ],
  [
    "tcs",
    {
      source: {
        label: "TCS candidate report on Reddit",
        url: "https://www.reddit.com/r/TCS_India/comments/1uf9gc2/",
      },
      personal:
        "Tell me about a project where you compared different approaches. What made you choose the one you used?",
      technical:
        "Pick a project you know well. How did you compare your solution against other methods before choosing it?",
    },
  ],
  [
    "cognizant",
    {
      source: {
        label: "Cognizant candidate report on Reddit",
        url: "https://www.reddit.com/r/Cognizant_benchers/comments/1qnkdq5/",
      },
      personal:
        "Tell me about a project that required an unfamiliar technology. How did you get up to speed?",
      technical:
        "What was the hardest technical decision in a recent project, and how did you check your solution?",
    },
  ],
]);

export function companyOpener(company: string, role: string, mode: string) {
  const key = company.toLowerCase();
  const entry = companies.get(key);
  if (!entry) return;
  let question = mode === "Technical" ? entry.technical : entry.personal;
  if (
    mode === "Technical" &&
    key === "cognizant" &&
    /sql|data|database/i.test(role)
  )
    question =
      "How would you use SQL to find customers whose names start with two consecutive R characters?";
  if (
    mode === "Technical" &&
    key === "tcs" &&
    /software|developer|coding|programming/i.test(role)
  )
    question =
      "You can climb one or two steps at a time. How would you count the different ways to reach step n?";
  return { id: 1, question, source: entry.source };
}

// Keep the core HR topics in both five- and ten-question interviews.
const hrTopics = [
  [
    "Would you be open to relocating for this role?",
    "If the role required relocation, what would you need to know before deciding?",
    "The team needs someone on site next month. How would you discuss relocation if that timeline was difficult?",
  ],
  [
    "What shifts would you be comfortable working?",
    "How would you handle a schedule that rotates between day and night shifts?",
    "A project needs weekend and night shifts at short notice. How would you discuss your availability and limits?",
  ],
  [
    "Where do you see yourself in five years?",
    "Where do you see yourself in five years, and how would this role help you get there?",
    "Where do you see yourself in five years, and how would you adjust your plan if your preferred role changed?",
  ],
];

export function hrQuestion(
  id: number,
  level: string,
  role: string,
  company: string,
) {
  const position = role + (company ? " at " + company : "");
  if (id === 1)
    return "What interests you most about the " + position + " role?";
  if (id <= 4)
    return hrTopics[id - 2][level === "Hard" ? 2 : level === "Medium" ? 1 : 0];
  return [
    "What would you want to learn in your first month in this role?",
    "How would you respond if a manager gave you feedback you disagreed with?",
    "Tell me about a time you helped a colleague meet a deadline.",
    "How would you handle two urgent requests from different managers?",
    "What notice would you need before starting a new role?",
    "What would you like to ask about the team or the role?",
  ][id - 5];
}
