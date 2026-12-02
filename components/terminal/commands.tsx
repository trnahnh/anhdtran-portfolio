import { projects } from "@/lib/data/projects";
import { experiences } from "@/lib/data/experiences";
import { contacts } from "@/lib/data/contacts";
import { LEGS, VARSITY } from "@/lib/data/journey";

export type OutputLineType =
  | "command"
  | "response"
  | "error"
  | "system"
  | "accent";

export interface OutputLine {
  type: OutputLineType;
  text: string;
  columns?: [string, string];
  /** Makes the second column a link, for rows that show a handle, not a URL. */
  href?: string;
}

const DOB = new Date(2006, 4, 11);

// Matches metadataBase in app/layout.tsx; terminal links are plain text.
const SITE_URL = "https://anhdtrn.com";

function getAge(): number {
  const today = new Date();
  let age = today.getFullYear() - DOB.getFullYear();
  const m = today.getMonth() - DOB.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < DOB.getDate())) age--;
  return age;
}

interface CommandDef {
  description: string;
  execute: () => OutputLine[];
  /** Left out of `help` and Tab completion, so it stays an easter egg. */
  hidden?: boolean;
}

const COMMANDS: Record<string, CommandDef> = {
  help: {
    description: "List all available commands",
    execute: () => {
      const entries = Object.entries(COMMANDS).filter(([, cmd]) => !cmd.hidden);
      const lines: OutputLine[] = [{ type: "accent", text: "" }];
      for (const [name, cmd] of entries) {
        lines.push({
          type: "response",
          text: "",
          columns: [name, cmd.description],
        });
      }
      lines.push({ type: "accent", text: "" });
      lines.push({
        type: "system",
        text: "Arrow keys for history  \u00B7  Tab to autocomplete  \u00B7  Esc to exit",
      });
      return lines;
    },
  },

  whoami: {
    description: "Who am I?",
    execute: () => [
      {
        type: "response",
        text: `Anh Tran, ${getAge()} \u2014 Full-stack Developer & Powerlifting Enthusiast`,
      },
    ],
  },

  about: {
    description: "About me",
    execute: () => [
      { type: "accent", text: "" },
      {
        type: "response",
        text: "Hey! I'm Anh Tran, a full-stack developer from Vietnam based in Cincinnati.",
      },
      {
        type: "response",
        text: `${getAge()} years old, currently studying and building software.`,
      },
      {
        type: "response",
        text: "I love crafting polished user experiences and working on AI-powered tools.",
      },
      {
        type: "response",
        text: "When I'm not coding, you'll find me powerlifting or deep-diving into anatomy.",
      },
      { type: "accent", text: "" },
    ],
  },

  projects: {
    description: "List all projects",
    execute: () => {
      const lines: OutputLine[] = [{ type: "accent", text: "" }];
      projects.forEach((p) => {
        const alt = p.nameAlt ? ` ${p.nameAlt}` : "";
        const badge = p.status === "current" ? "  \u25CF active" : "";
        lines.push({ type: "accent", text: `${p.name}${alt}  [${p.area}]${badge}` });
        lines.push({ type: "response", text: p.description });
        // The same measured headline the homepage shows beside the card.
        if (p.metric) {
          lines.push({
            type: "response",
            text: `\u25B8 ${p.metric.value} ${p.metric.label} (measured ${p.metric.measured})`,
          });
        }
        if (p.techStack?.length) {
          lines.push({ type: "system", text: p.techStack.join(" \u00B7 ") });
        }
        lines.push({ type: "response", text: p.link });
        if (p.caseStudy) {
          lines.push({
            type: "response",
            text: `case study: ${SITE_URL}/projects/${p.slug}`,
          });
        }
        lines.push({ type: "response", text: "" });
      });
      return lines;
    },
  },

  experience: {
    description: "Work experience",
    execute: () => {
      const lines: OutputLine[] = [{ type: "accent", text: "" }];
      experiences.forEach((e) => {
        const badge =
          e.status === "current"
            ? "  \u25CF current"
            : e.status === "future"
              ? "  \u25CB incoming"
              : "";
        lines.push({
          type: "accent",
          text: `${e.title} @ ${e.company}${e.team ? ` (${e.team.name})` : ""}${badge}`,
        });
        if (e.description) {
          lines.push({ type: "response", text: e.description });
        }
        if (e.impact) {
          lines.push({ type: "response", text: `▸ ${e.impact}` });
        }
        lines.push({ type: "response", text: "" });
      });
      return lines;
    },
  },

  contact: {
    description: "Contact information",
    execute: () => {
      const lines: OutputLine[] = [{ type: "accent", text: "" }];
      contacts.forEach((c) => {
        lines.push({ type: "response", text: "", columns: [c.label, c.value], href: c.href });
      });
      lines.push({ type: "accent", text: "" });
      return lines;
    },
  },

  skills: {
    description: "Technical skills",
    execute: () => {
      const techSet = new Set<string>();
      projects.forEach((p) => p.techStack?.forEach((t) => techSet.add(t)));
      const sorted = [...techSet].sort();
      return [
        { type: "accent", text: "" },
        { type: "response", text: sorted.join(" \u00B7 ") },
        { type: "accent", text: "" },
      ];
    },
  },

  clear: {
    description: "Clear terminal",
    execute: () => [],
  },

  exit: {
    description: "Exit terminal",
    execute: () => [],
  },

  theme: {
    description: "Toggle dark/light theme",
    execute: () => {
      const isDark = document.documentElement.classList.contains("dark");
      const newTheme = isDark ? "light" : "dark";
      localStorage.setItem("theme", newTheme);
      document.documentElement.classList.add("theme-transitioning");
      document.documentElement.classList.toggle("dark", newTheme === "dark");
      setTimeout(() => {
        document.documentElement.classList.remove("theme-transitioning");
      }, 300);
      return [{ type: "system", text: `Switched to ${newTheme} mode.` }];
    },
  },

  traceroute: {
    description: "How I got here",
    execute: () => {
      const hostW = Math.max(...LEGS.map((l) => l.place.host.length)) + 2;
      const spanW = Math.max(...LEGS.map((l) => l.span.length)) + 2;
      const last = LEGS.length - 1;
      return [
        { type: "accent", text: "" },
        { type: "system", text: `traceroute to anh (present), ${LEGS.length} hops max` },
        ...LEGS.map((leg, i): OutputLine => ({
          type: i === last ? "accent" : "response",
          text: (
            `${String(i + 1).padStart(2)}  ${leg.place.code}  ` +
            `${leg.place.host.padEnd(hostW)}${leg.span.padEnd(spanW)}` +
            (leg.kind === "stop" || leg.kind === "now" ? leg.title : "") +
            (i === last ? "  * * *" : "")
          ).trimEnd(),
        })),
        { type: "system", text: "    (still routing)" },
        { type: "response", text: "" },
        { type: "response", text: "ex-varsity, selective team:" },
        ...VARSITY.map(
          (s): OutputLine => ({
            type: "response",
            text: `  ${s.name.toLowerCase().padEnd(15)}${s.school.span}  ${s.school.title}`,
          }),
        ),
        { type: "accent", text: "" },
      ];
    },
  },

  yc: {
    description: "Y Combinator",
    hidden: true,
    execute: () => [
      { type: "accent", text: "" },
      { type: "response", text: "  +-----------+" },
      { type: "response", text: "  |  \\     /  |" },
      { type: "response", text: "  |   \\   /   |" },
      { type: "response", text: "  |    \\ /    |" },
      { type: "response", text: "  |     |     |" },
      { type: "response", text: "  |     |     |" },
      { type: "response", text: "  +-----------+" },
      { type: "response", text: "" },
      { type: "accent", text: "Y Combinator Startup School, 2026" },
      { type: "response", text: "You found the hidden command. There's a photo, too:" },
      {
        type: "system",
        text: `go poke the orange planet on ${SITE_URL}/profile`,
      },
      { type: "accent", text: "" },
    ],
  },
};

export const COMMAND_NAMES = Object.keys(COMMANDS).filter(
  (name) => !COMMANDS[name].hidden,
);

export function executeCommand(input: string): OutputLine[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();

  const commandDef = COMMANDS[cmd];
  if (!commandDef) {
    return [{ type: "error", text: `bash: ${cmd}: command not found` }];
  }

  return commandDef.execute();
}
