import type { MessageTemplate, TemplateId } from "./types";

export const STORAGE_KEY = "linkedinMessageHelperState";
export const MAX_RECENT_JOBS = 20;

const now = () => new Date().toISOString();

export const LEGACY_DEFAULT_TEMPLATE_BODIES = {
  employee:
    "Hi {{recipientName}},\n\nI recently applied for the {{jobTitle}} role at {{companyName}}.\nJob link: {{jobLink}}\n\nI came across your profile and wanted to reach out. If you feel my background could be a fit, I would really appreciate a referral.\n\nThank you for your time.",
  hr:
    "Hi {{recipientName}},\n\nI recently applied for the {{jobTitle}} role at {{companyName}}.\nJob link: {{jobLink}}\n\nI’m very interested in this opportunity and would be grateful if you could take a quick look at my profile or resume for this role.\n\nThank you for your time."
} as const;

export function getDefaultTemplates(): Record<TemplateId, MessageTemplate> {
  return {
    employee: {
      id: "employee",
      label: "Employee referral",
      body:
        "Hello {{name}},\nI hope you’re doing well! I’m reaching out because I’m applying for the {{job_position}} role at {{company_name}} and would greatly appreciate your referral if you feel it’s a good fit.\n\nMy 4+ years of experience in MERN stack might align closely with the role’s requirements. I’ve attached my resume for your reference.\n\nThank you for considering this request. I truly value your support!\n\nJob Link: {{job_link}}\nResume Link: https://drive.google.com/file/d/1ab56V3zTAU08QL4U6BBqv_ghMATukErI/view?usp=sharing\nIntroduction Video Link: https://drive.google.com/file/d/1sx5Mt3hmazOsb8sDAJBGJRHpD_fItK57/view?usp=sharing\n\nBest regards,\nRoshan Kumar Sharma\n+91 9681021746\nhttps://www.linkedin.com/in/roshan-kumar-sharma/",
      updatedAt: now()
    },
    hr: {
      id: "hr",
      label: "HR interview / resume review",
      body:
        "Hello {{name}},\nI hope you’re doing well! I am writing to express my keen interest in the {{job_position}} role at {{company_name}}.\n\nWith 4+ years of hands-on experience as a backend developer, specializing in the MERN tech stack, I am excited by the opportunity to contribute my skills in your company.\n\nThank you for considering my application. Should you require any further information or details, please feel free to reach out to me.\n\nJob Link: {{job_link}}\nResume Link: https://drive.google.com/file/d/1ab56V3zTAU08QL4U6BBqv_ghMATukErI/view?usp=sharing\nIntroduction Video Link: https://drive.google.com/file/d/1sx5Mt3hmazOsb8sDAJBGJRHpD_fItK57/view?usp=sharing\n\nBest regards,\nRoshan Kumar Sharma\n+91 9681021746\nhttps://www.linkedin.com/in/roshan-kumar-sharma/",
      updatedAt: now()
    }
  };
}
