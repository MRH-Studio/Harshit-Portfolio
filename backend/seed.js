import { projects as archived } from "../src/data/projects.ts";
import { slugify, sections } from "./model.js";
const original = "/original/";
const groups = [
  [
    "Web Development",
    "Code2",
    "Responsive websites|Frontend development|Backend development|Full-stack applications|Administrative dashboards",
  ],
  [
    "Software Development",
    "Layers",
    "Desktop applications|Utility software|Python applications|Java applications",
  ],
  [
    "Database Management",
    "Database",
    "SQL Server Management|MySQL|MongoDB|Database management",
  ],
  [
    "DevOps & Deployment",
    "Workflow",
    "Docker|GitHub Actions|CI/CD|Self-hosted runners|Deployment automation",
  ],
  [
    "Cloud & Infrastructure",
    "Cloud",
    "Oracle Cloud|Linux VPS|Cloudflare Tunnel|Server management",
  ],
  [
    "Automation & AI Workflows",
    "BrainCircuit",
    "n8n|Workflow Design|Webhook Integration|Ollama (Local LLMs)|API Integration|AI-assisted development",
  ],
  [
    "API & Integration",
    "Link",
    "REST APIs|Webhooks|Payment workflows|Third-party integrations",
  ],
  [
    "Application Architecture",
    "Blocks",
    "Authentication|Role-based access|Persistent storage|Administrative systems",
  ],
  [
    "Data Visualization & BI",
    "ChartColumn",
    "Power BI|Excel|Data visualization",
  ],
  [
    "System Administration",
    "Monitor",
    "Windows|Linux|PowerShell|Hyper-V|Virtualization",
  ],
  ["Programming Languages", "Braces", "Python|C|Java"],
  ["Tools & IDEs", "Wrench", "NetBeans (Java GUI Form Design)|VS Code"],
  [
    "Office & Productivity Tools",
    "FileText",
    "Microsoft Word|Microsoft PowerPoint|Microsoft Excel",
  ],
];
const levels = {
  Python: 92,
  C: 85,
  Java: 88,
  "SQL Server Management": 90,
  MySQL: 85,
  "Power BI": 80,
  "NetBeans (Java GUI Form Design)": 90,
  "VS Code": 95,
  "Microsoft Word": 95,
  "Microsoft PowerPoint": 90,
  "Microsoft Excel": 90,
  n8n: 85,
  "Workflow Design": 85,
  "Webhook Integration": 80,
  "Ollama (Local LLMs)": 80,
  "API Integration": 75,
};
const certs = {
  Python: "python",
  C: "c",
  "SQL Server Management": "sql-server",
};
const live = [
  "MRH PDF Hub",
  "MRH Study Hub",
  "MRH Study Portal",
  "Shubh Lakshmi Property",
];
const legacy = [
  [
    "AI Voice Assistant",
    "A Python-based desktop voice assistant that responds to voice commands to open apps, search the web, and automate daily tasks using SpeechRecognition and pyttsx3.",
    "voice-assistant",
    "Python|SpeechRecognition|pyttsx3",
    "mrh408520-blip/voice-assistant",
  ],
  [
    "Portfolio Website",
    "A modern portfolio website built using React and Tailwind CSS to showcase projects, skills, and contact information with smooth animations.",
    "portfolio",
    "React|Tailwind CSS|Vite",
    "harshu64325/ccn-glow-folio",
  ],
  [
    "Store Management System (Java + MySQL)",
    "A complete desktop-based Store Management System built using Java (NetBeans) and MySQL. Supports inventory management, billing system, and includes an EXE installer with a full SQL database setup.",
    "store-management",
    "Java|NetBeans|MySQL|JDBC",
    "mrh408520-blip/store-management-system",
  ],
];
const services = [
  "Website Development",
  "Web Application Development",
  "Desktop Application Development",
  "AI & Workflow Automation",
  "API Integration",
  "Database Solutions",
  "Docker Deployment",
  "CI/CD Configuration",
  "Server & Infrastructure Management",
  "Maintenance & Technical Support",
];
export const seed = {
  profile: [
    {
      title: "Harshit",
      identity: "Founder of MRH Studio",
      designation:
        "Software Developer · Application Developer · Automation & Deployment",
      introduction:
        "I build web applications, automate workflows, and deploy self-hosted solutions for businesses and individuals.",
      biography:
        "I’m Harshit, a software developer and the founder of MRH Studio. I build practical applications that solve real-world problems.",
      background:
        "My work at C.C.N focuses on building modern web applications and writing clean, maintainable code.",
      interests:
        "Open-source projects, exploring new technologies, and sharing knowledge with the developer community.",
      objective:
        "Turn real-world ideas into stable, secure, and user-friendly digital products.",
      location: "Roorkee, India",
      email: "mrh408520@gmail.com",
      alternateEmail: "mrh408250@gmail.com",
      phone: "+91 93898 83632",
      github: "https://github.com/mrh408520-blip",
      linkedin: "https://www.linkedin.com/in/mr-harshit-046473412/",
      photo: original + "developer-photo.jpg",
    },
  ],
  branding: [
    {
      title: "MRH Studio",
      introduction:
        "A personal technology studio focused on building, deploying, and maintaining modern digital solutions.",
      capabilities: [
        "Web Development",
        "Application Development",
        "Automation & Deployment",
      ],
      enquiryLabel: "Start a Project",
    },
  ],
  capabilities: groups.map(([title, icon], i) => ({
    title,
    icon,
    featured: i < 10,
  })),
  skills: groups.flatMap(([category, , names]) =>
    names.split("|").map((title) => ({
      title,
      category,
      proficiency: levels[title],
      certificate: certs[title]
        ? original + "certificates/" + certs[title] + ".pdf"
        : "",
    })),
  ),
  projects: [
    ...live.map((title, i) => ({
      title,
      live: "https://" + slugify(title) + ".themrhstudio.dpdns.org/",
      category: ["Utilities", "Education", "Education", "Real estate"][i],
      summary: [
        "An online collection of PDF tools.",
        "An educational resource hub.",
        "A portal for students and study resources.",
        "A real estate property website.",
      ][i],
      status: "Live",
      featured: true,
    })),
    ...legacy.map(([title, summary, image, tech, repo], i) => ({
      title,
      summary,
      thumbnail: original + image + ".png",
      category: i === 1 ? "Web" : "Desktop",
      technologies: tech.split("|"),
      github: "https://github.com/" + repo,
      live: i === 1 ? "https://mrh408520.netlify.app/" : "",
    })),
    ...archived.map((p) => ({
      title: p.title,
      summary: p.description,
      thumbnail: p.image,
      technologies: p.techStack,
      category: p.tags.join(" · "),
      visible: false,
    })),
  ].map((p) => ({ ...p, slug: slugify(p.title) })),
  services: services.map((title, i) => ({
    title,
    slug: slugify(title),
    icon: groups[i][1],
    enquiryLabel: "Enquire about this service",
  })),
  certificates: Object.entries(certs).map(([title, file]) => ({
    title,
    file: original + "certificates/" + file + ".pdf",
    downloadable: true,
  })),
  navigation: sections.map((section) => ({
    section,
    title: section[0].toUpperCase() + section.slice(1),
    ...(section === "mrh-ecosystem" && {
      title: "Ecosystem",
      heading: "MRH Studio",
      image: "/original/ecosystem-motion.svg",
      // The studio card occupies the right half of the About row at order 2.
      order: 2,
    }),
  })),
  loading: [
    {
      title: "MRH Studio",
      subtitle: "",
      enabled: true,
      progress: true,
      maximum: 4000,
      speed: 1000,
      animation: "Pulse",
      background: "#070f1d",
      color: "#36ceff",
    },
  ],
  appearance: [{ title: "Appearance", theme: "dark", favicon: "/Harshit.ico" }],
  resume: [{ title: "Download résumé", file: "/Resume.pdf" }],
  seo: [
    {
      title: "Harshit | Founder of MRH Studio",
      path: "/",
      description:
        "Software development, automation and deployment by Harshit, founder of MRH Studio.",
      image: original + "developer-photo.jpg",
    },
  ],
  settings: [
    {
      title: "General settings",
      privacy:
        "We store enquiries to respond to your request. Reviews are published only after moderation and consent. Reviewer email addresses remain private.",
      notifications: false,
      replies: true,
    },
  ],
};
export async function migrate(db) {
  for (const [type, items] of Object.entries(seed)) {
    for (const [order, item] of items.entries()) {
      const _id = type + "-" + order;
      // A retained seed marker also preserves intentional administrator deletions.
      if (await db.collection("migrations").findOne({ _id })) continue;
      await db.collection(type).updateOne(
        { _id },
        {
          $setOnInsert: {
            visible: true,
            order,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...item,
          },
        },
        { upsert: true },
      );
      await db
        .collection("migrations")
        .updateOne(
          { _id },
          { $setOnInsert: { at: new Date() } },
          { upsert: true },
        );
    }
  }
  const headingMigration = { _id: "rename-ecosystem-heading" };
  if (!(await db.collection("migrations").findOne(headingMigration))) {
    await db.collection("navigation").updateOne(
      { section: "mrh-ecosystem", heading: "MRH Studio Ecosystem" },
      { $set: { heading: "MRH Studio" } },
    );
    await db.collection("migrations").updateOne(
      headingMigration, { $setOnInsert: { at: new Date() } }, { upsert: true },
    );
  }
  const orgDefaults = {
    organizationGithub: "https://github.com/MRH-Studio",
    organizationVisible: true,
    organizationIcon: "Organization",
    organizationOrder: 3,
  };
  for (const [key, value] of Object.entries(orgDefaults)) {
    await db
      .collection("profile")
      .updateOne(
        { _id: "profile-0", [key]: { $exists: false } },
        { $set: { [key]: value } },
      );
  }
  // Adopt the four verified landing-page captures once, preserving subsequent CMS replacements.
  for (const title of live) {
    const slug = slugify(title),
      marker = "live-thumbnail-" + slug;
    if (await db.collection("migrations").findOne({ _id: marker })) continue;
    await db
      .collection("projects")
      .updateOne(
        { slug, thumbnail: { $in: [null, ""] } },
        { $set: { thumbnail: "/original/live-projects/" + slug + ".webp" } },
      );
    await db
      .collection("migrations")
      .updateOne(
        { _id: marker },
        { $setOnInsert: { at: new Date() } },
        { upsert: true },
      );
  }
}
