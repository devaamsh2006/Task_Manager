import OpenAI from "openai";
import { aiOutputSchema, type PlannerInput } from "@/lib/schemas";

const MODEL = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";
const FALLBACK_MODELS = (process.env.OPENROUTER_FALLBACK_MODELS || "")
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);
const MAX_RETRIES_PER_MODEL = Number(process.env.OPENROUTER_MAX_RETRIES_PER_MODEL || "1");
const INITIAL_RETRY_DELAY_MS = Number(process.env.OPENROUTER_INITIAL_RETRY_DELAY_MS || "700");
const MAX_DYNAMIC_MODELS = Number(process.env.OPENROUTER_MAX_DYNAMIC_MODELS || "4");
const MAX_TOTAL_AI_TIME_MS = Number(process.env.OPENROUTER_MAX_TOTAL_AI_TIME_MS || "120000");
const OPENROUTER_PER_ATTEMPT_TIMEOUT_MS = Number(
  process.env.OPENROUTER_PER_ATTEMPT_TIMEOUT_MS || "15000"
);

type OpenRouterModelRecord = {
  id?: string;
  name?: string;
  pricing?: {
    prompt?: string;
    completion?: string;
  };
};

function safeJsonParse(input: string) {
  try {
    return JSON.parse(input);
  } catch {
    return null;
  }
}

function extractFirstJsonObject(input: string) {
  const trimmed = input.trim();
  const direct = safeJsonParse(trimmed);

  if (direct) {
    return direct;
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  return safeJsonParse(trimmed.slice(start, end + 1));
}

function ensureStringArray(value: unknown, fallback: string[] = []) {
  if (Array.isArray(value)) {
    const arr = value
      .map((item) => String(item ?? "").trim())
      .filter((item) => item.length > 0);
    return arr.length ? arr : fallback;
  }

  if (typeof value === "string") {
    const single = value.trim();
    return single ? [single] : fallback;
  }

  return fallback;
}

function ensurePositiveNumber(value: unknown, fallback: number) {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return fallback;
  }
  return num;
}

function ensurePositiveInt(value: unknown, fallback: number) {
  const num = ensurePositiveNumber(value, fallback);
  return Math.max(1, Math.round(num));
}

function formatDateYYYYMMDD(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function sanitizeGoalTopic(goal: string) {
  return goal
    .replace(/\bin\s+\d+\s*(day|days|week|weeks|month|months|year|years)\b/gi, "")
    .replace(/\bstudy\s*plan\s*(for)?\s*\d*\s*(day|days|week|weeks|month|months|year|years)?\b/gi, "")
    .replace(/\bprepare\b/gi, "")
    .replace(/\blearn\b/gi, "")
    .replace(/\bfor\s+\d+\s*(day|days|week|weeks|month|months|year|years)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildComputerNetworksSyllabus() {
  return [
    {
      topic: "Network Fundamentals and Architecture",
      subtopics: [
        "OSI and TCP/IP models",
        "Network types (LAN, MAN, WAN)",
        "Performance metrics: bandwidth, latency, throughput",
        "Encapsulation and protocol data units",
        "Network devices: hubs, switches, routers, gateways",
      ],
    },
    {
      topic: "Physical and Data Link Layer",
      subtopics: [
        "Transmission media and signaling basics",
        "Error detection and correction (CRC, checksum)",
        "Framing and flow control",
        "MAC addressing and ARP",
        "Ethernet standards and frame format",
        "VLAN basics and switch operation",
      ],
    },
    {
      topic: "Network Layer and IP Addressing",
      subtopics: [
        "IPv4 packet structure and forwarding",
        "Subnetting and CIDR",
        "IPv6 basics and header structure",
        "ICMP and diagnostics",
        "NAT and private/public addressing",
        "Static vs dynamic routing overview",
      ],
    },
    {
      topic: "Routing Algorithms and Protocols",
      subtopics: [
        "Distance-vector routing and Bellman-Ford",
        "Link-state routing and Dijkstra",
        "RIP, OSPF, and BGP overview",
        "Hierarchical routing concepts",
        "Route aggregation and policy routing",
      ],
    },
    {
      topic: "Transport Layer",
      subtopics: [
        "UDP characteristics and use cases",
        "TCP connection establishment and termination",
        "Reliable data transfer principles",
        "Sliding window and flow control",
        "Congestion control (AIMD, slow start)",
        "Socket abstraction and ports",
      ],
    },
    {
      topic: "Application Layer Protocols",
      subtopics: [
        "DNS resolution process",
        "HTTP/HTTPS request-response model",
        "SMTP, POP3, and IMAP basics",
        "FTP and secure file transfer",
        "DHCP operation and lease process",
      ],
    },
    {
      topic: "Wireless and Mobile Networking",
      subtopics: [
        "Wi-Fi architecture and 802.11 basics",
        "CSMA/CA and channel access",
        "Cellular generations overview (3G/4G/5G)",
        "Mobility and handoff fundamentals",
        "Wireless security basics",
      ],
    },
    {
      topic: "Network Security and Cryptography Basics",
      subtopics: [
        "Threats: spoofing, sniffing, DDoS",
        "Symmetric and asymmetric encryption basics",
        "TLS/SSL handshake overview",
        "Firewalls, IDS, and VPN concepts",
        "Authentication and access control",
      ],
    },
    {
      topic: "Congestion, QoS, and Traffic Management",
      subtopics: [
        "Congestion causes and control goals",
        "Queue management basics",
        "Traffic shaping and policing",
        "QoS metrics and service classes",
        "Scheduling strategies and fairness",
      ],
    },
    {
      topic: "Network Management and Troubleshooting",
      subtopics: [
        "Monitoring tools and logs",
        "SNMP concepts and MIBs",
        "Common troubleshooting workflow",
        "Ping, traceroute, and packet capture",
        "Case-based diagnosis practice",
      ],
    },
  ];
}

function selectDetailedFallbackSyllabus(goal: string) {
  const normalized = goal.toLowerCase();

  if (normalized.includes("computer network") || normalized.includes("networking")) {
    return buildComputerNetworksSyllabus();
  }

  return null;
}

function buildFallbackSyllabus(goal: string) {
  const subjectSpecific = selectDetailedFallbackSyllabus(goal);
  if (subjectSpecific) {
    return subjectSpecific;
  }

  const focus = sanitizeGoalTopic(goal) || goal;

  return [
    {
      topic: `Fundamentals of ${focus}`,
      subtopics: ["Core terminology", "Scope and prerequisites", "High-level overview"],
    },
    {
      topic: `Core Concepts in ${focus}`,
      subtopics: ["Primary concepts", "Concept relationships", "Common examples"],
    },
    {
      topic: `Applied Problem Solving for ${focus}`,
      subtopics: ["Practice questions", "Worked examples", "Error analysis"],
    },
    {
      topic: `Advanced Coverage in ${focus}`,
      subtopics: ["Edge cases", "Comparative approaches", "Performance considerations"],
    },
    {
      topic: `Revision and Consolidation of ${focus}`,
      subtopics: ["Summary notes", "Flash review", "Weak-area reinforcement"],
    },
    {
      topic: `Assessment Readiness for ${focus}`,
      subtopics: ["Mock tests", "Time-bound practice", "Final gap closure"],
    },
  ];
}

function buildStudyDates(input: PlannerInput, targetSessions: number) {
  const workingSet = new Set(input.workingDays);
  const start = new Date(`${input.startDate}T00:00:00`);
  const deadline = input.deadline ? new Date(`${input.deadline}T00:00:00`) : null;
  const dates: string[] = [];

  const cursor = new Date(start);
  let guard = 0;
  const maxDays = deadline ? 365 : 240;

  while (dates.length < targetSessions && guard < maxDays) {
    const dayOfWeek = cursor.getDay();
    if (workingSet.has(dayOfWeek)) {
      dates.push(formatDateYYYYMMDD(cursor));
    }

    if (deadline && cursor >= deadline && dates.length > 0) {
      break;
    }

    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }

  if (!dates.length) {
    dates.push(input.startDate);
  }

  return dates;
}

function buildFallbackWeeklyMilestones(totalDays: number, goal: string) {
  const weekCount = Math.max(1, Math.ceil(totalDays / 7));
  const focus = sanitizeGoalTopic(goal) || goal;
  const milestones = [] as Array<{ week: number; goal: string }>;

  for (let week = 1; week <= weekCount; week += 1) {
    if (week === 1) {
      milestones.push({ week, goal: `Build strong fundamentals of ${focus}.` });
    } else if (week === weekCount) {
      milestones.push({ week, goal: `Complete final revision and full mock practice for ${focus}.` });
    } else {
      milestones.push({ week, goal: `Finish planned core and applied modules for week ${week}.` });
    }
  }

  return milestones;
}

function buildFallbackPlan(input: PlannerInput) {
  const syllabus = buildFallbackSyllabus(input.goal);
  const hasDeadline = Boolean(input.deadline);
  const targetSessions = hasDeadline ? 42 : 28;
  const dates = buildStudyDates(input, targetSessions);

  const plan = dates.map((date, index) => {
    const day = index + 1;
    const topicBlock = syllabus[index % syllabus.length];
    const pickedSubtopic = topicBlock.subtopics[index % topicBlock.subtopics.length];

    return {
      day,
      date,
      topics: [topicBlock.topic],
      subtopics: [pickedSubtopic],
      hours: input.hoursPerDay,
      checkpoint: `Complete ${pickedSubtopic.toLowerCase()} for ${topicBlock.topic}.`,
    };
  });

  return {
    syllabus,
    plan,
    weekly_milestones: buildFallbackWeeklyMilestones(plan.length, input.goal),
  };
}

function normalizeAiOutput(parsed: unknown, input: PlannerInput) {
  const root = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;

  const syllabusRaw = root.syllabus;
  const planRaw = root.plan;
  const milestonesRaw = root.weekly_milestones ?? root.weeklyMilestones;

  const syllabus = Array.isArray(syllabusRaw)
    ? syllabusRaw
        .map((item) => {
          const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const topic = String(row.topic ?? row.name ?? "").trim();
          const subtopics = ensureStringArray(row.subtopics ?? row.subTopics);
          if (!topic || !subtopics.length) {
            return null;
          }
          return { topic, subtopics };
        })
        .filter(Boolean)
    : [];

  const plan = Array.isArray(planRaw)
    ? planRaw
        .map((item, index) => {
          const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const day = ensurePositiveInt(row.day, index + 1);
          const date = String(row.date ?? row.day_date ?? "").trim();
          const topics = ensureStringArray(row.topics ?? row.topic);
          const subtopics = ensureStringArray(
            row.subtopics ?? row.subTopics ?? row.subtopic,
            topics.length ? topics : []
          );
          const hours = ensurePositiveNumber(row.hours ?? row.estimated_hours ?? row.duration, input.hoursPerDay);
          const checkpoint = String(row.checkpoint ?? row.outcome ?? "").trim() ||
            `Complete ${topics[0] || "assigned topic"} and revise notes.`;

          if (!date || !topics.length || !subtopics.length) {
            return null;
          }

          return {
            day,
            date,
            topics,
            subtopics,
            hours,
            checkpoint,
          };
        })
        .filter(Boolean)
    : [];

  const weekly_milestones = Array.isArray(milestonesRaw)
    ? milestonesRaw
        .map((item, index) => {
          const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const week = ensurePositiveInt(row.week, index + 1);
          const goal = String(row.goal ?? row.milestone ?? row.target ?? "").trim();
          if (!goal) {
            return null;
          }
          return { week, goal };
        })
        .filter(Boolean)
    : [];

  return {
    syllabus,
    plan,
    weekly_milestones,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorStatus(error: unknown) {
  if (typeof error !== "object" || !error) {
    return null;
  }

  const candidate = error as { status?: unknown; code?: unknown };

  if (typeof candidate.status === "number") {
    return candidate.status;
  }

  if (typeof candidate.code === "number") {
    return candidate.code;
  }

  return null;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown provider error";
}

function isRetryableProviderError(error: unknown) {
  const status = getErrorStatus(error);
  return status === 429 || status === 408 || status === 503 || status === 504;
}

function shouldSkipModelImmediately(error: unknown) {
  const status = getErrorStatus(error);
  if (status === 404) {
    return true;
  }

  const message = getErrorMessage(error).toLowerCase();
  if (message.includes("no endpoints found")) {
    return true;
  }

  return false;
}

function isModelLikelyFree(model: OpenRouterModelRecord) {
  const id = model.id || "";
  if (id.endsWith(":free")) {
    return true;
  }

  const promptCost = model.pricing?.prompt;
  const completionCost = model.pricing?.completion;
  return promptCost === "0" && completionCost === "0";
}

async function fetchDynamicFreeModels(apiKey: string) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/models", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return [];
    }

    const payload = (await response.json()) as { data?: OpenRouterModelRecord[] };
    const models = payload.data || [];

    const freeIds = models
      .filter((model) => model.id && isModelLikelyFree(model))
      .map((model) => model.id as string);

    const llamaFirst = freeIds.sort((a, b) => {
      const aLlama = a.toLowerCase().includes("llama") ? 0 : 1;
      const bLlama = b.toLowerCase().includes("llama") ? 0 : 1;
      return aLlama - bLlama;
    });

    return llamaFirst.slice(0, MAX_DYNAMIC_MODELS);
  } catch {
    return [];
  }
}

async function getCandidateModels(apiKey: string) {
  const dynamicModels = await fetchDynamicFreeModels(apiKey);
  const ordered = [MODEL, ...FALLBACK_MODELS, ...dynamicModels];
  return Array.from(new Set(ordered));
}

async function askForJson(prompt: string) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured.");
  }

  const openai = new OpenAI({
    apiKey,
    baseURL: "https://openrouter.ai/api/v1",
  });

  const models = await getCandidateModels(apiKey);
  const errors: string[] = [];
  const startedAt = Date.now();

  console.info("[AI] Candidate models:", models.join(", "));

  for (const model of models) {
    if (Date.now() - startedAt > MAX_TOTAL_AI_TIME_MS) {
      errors.push("Global AI timeout reached before trying remaining models.");
      break;
    }

    for (let attempt = 1; attempt <= MAX_RETRIES_PER_MODEL; attempt += 1) {
      if (Date.now() - startedAt > MAX_TOTAL_AI_TIME_MS) {
        errors.push("Global AI timeout reached during retries.");
        break;
      }

      try {
        console.info(`[AI] Trying model ${model} (attempt ${attempt}/${MAX_RETRIES_PER_MODEL})`);
        const completion = await openai.chat.completions.create({
          model,
          temperature: 0.2,
          max_tokens: 1400,
          messages: [
            {
              role: "system",
              content:
                "You are an academic planning assistant. Return valid JSON only. Do not include markdown or prose.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
        }, { timeout: OPENROUTER_PER_ATTEMPT_TIMEOUT_MS });

        return completion.choices[0]?.message.content || "";
      } catch (error) {
        const message = getErrorMessage(error);
        errors.push(`[${model} attempt ${attempt}] ${message}`);
        console.warn(`[AI] Model ${model} failed on attempt ${attempt}: ${message}`);

        if (shouldSkipModelImmediately(error)) {
          break;
        }

        if (!isRetryableProviderError(error)) {
          break;
        }

        const jitter = Math.floor(Math.random() * 300);
        const backoffMs = INITIAL_RETRY_DELAY_MS * 2 ** (attempt - 1) + jitter;
        await sleep(backoffMs);
      }
    }
  }

  throw new Error(
    "OpenRouter free models are currently rate-limited or unavailable. " +
      "Please retry shortly or configure a paid/byok model. Details: " +
      errors.slice(0, 6).join(" | ")
  );
}

async function generateUnifiedPlan(input: PlannerInput) {
  const prompt = [
    "Generate a complete learning plan in one response.",
    "First internally create and validate the syllabus for coverage and relevance, then produce day-wise schedule.",
    "Output STRICT JSON with this exact shape:",
    '{"syllabus":[{"topic":"","subtopics":[]}],"plan":[{"day":1,"date":"","topics":[],"subtopics":[],"hours":0,"checkpoint":""}],"weekly_milestones":[{"week":1,"goal":""}]}',
    `Input: ${JSON.stringify(input)}`,
    "Rules:",
    "1) Maintain logical progression from basics to advanced.",
    "2) Use only standard, widely accepted topics and avoid niche/irrelevant content.",
    "3) Ensure core topics are not missing.",
    "4) Every day must include topics, subtopics, hours, and checkpoint.",
    "5) Use only input workingDays and available hours.",
    "6) Keep workload balanced and realistic.",
    "7) No extra keys and no markdown.",
  ].join("\n");

  const raw = await askForJson(prompt);
  const parsed = extractFirstJsonObject(raw);
  const normalized = normalizeAiOutput(parsed, input);
  const withFallback = {
    syllabus: normalized.syllabus,
    plan: normalized.plan,
    weekly_milestones: normalized.weekly_milestones,
  };

  if (!withFallback.syllabus.length || !withFallback.plan.length || !withFallback.weekly_milestones.length) {
    console.warn("[AI] Normalized output incomplete. Using deterministic fallback plan.");
    const fallback = buildFallbackPlan(input);
    withFallback.syllabus = withFallback.syllabus.length ? withFallback.syllabus : fallback.syllabus;
    withFallback.plan = withFallback.plan.length ? withFallback.plan : fallback.plan;
    withFallback.weekly_milestones = withFallback.weekly_milestones.length
      ? withFallback.weekly_milestones
      : fallback.weekly_milestones;
  }

  const validated = aiOutputSchema.safeParse(withFallback);

  if (!validated.success) {
    const detail = validated.error.issues
      .slice(0, 4)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join(" | ");
    throw new Error(`Plan JSON failed schema validation. ${detail}`);
  }

  return validated.data;
}

export async function generateSmartPlan(input: PlannerInput) {
  return generateUnifiedPlan(input);
}
