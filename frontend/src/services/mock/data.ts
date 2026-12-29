/**
 * Central mock data definitions.
 *
 * All companies, people, jobs and results in this file are FICTIONAL and
 * exist only to demonstrate the product. Mock results are generated
 * deterministically from a seed (see generate.ts) so the same resume
 * always produces the same demo report.
 */

import type { AnalysisStage, Job } from '../../types'

// ---------- Analysis pipeline stages ----------

export const STAGES: AnalysisStage[] = [
  {
    key: 'validating',
    label: 'Validating uploaded documents',
    description: 'Checking file integrity, format and readability.'
  },
  {
    key: 'extracting',
    label: 'Extracting document content',
    description: 'Reading text and structure from the job description and resumes.'
  },
  {
    key: 'structuring',
    label: 'Structuring job and candidate information',
    description: 'Organising requirements, skills and experience into comparable data.'
  },
  {
    key: 'matching',
    label: 'Matching skills and experience',
    description: 'Comparing candidate evidence against the job requirements.'
  },
  {
    key: 'scoring',
    label: 'Calculating the match score',
    description: 'Weighting required skills, experience, projects and education.'
  },
  {
    key: 'report',
    label: 'Generating the analysis report',
    description: 'Writing the strengths, gaps and recommendations.'
  },
  {
    key: 'validation',
    label: 'Completing validation',
    description: 'Reviewing the report for consistency and completeness.'
  }
]

/** Relative duration of each stage, summing to 100. */
export const STAGE_WEIGHTS = [6, 14, 14, 20, 16, 22, 8]

/** Total simulated duration range for one analysis, in milliseconds. */
export const SCAN_DURATION_MS = { min: 16000, max: 23000 }

// ---------- Seed jobs (fictional) ----------

export const SEED_JOBS: Omit<Job, 'resumesAnalysed'>[] = [
  {
    id: 'job_seed_backend',
    title: 'Senior Backend Engineer',
    company: 'Northwind Analytics',
    fileName: 'senior-backend-engineer-jd.pdf',
    sizeBytes: 214_016,
    uploadedAt: '2026-12-14T09:24:00.000Z',
    status: 'active',
    description:
      'Own the services behind our analytics platform. You will design, build and operate APIs used by thousands of business customers, and help set the engineering standards for the backend group.',
    requiredSkills: ['TypeScript', 'Node.js', 'PostgreSQL', 'AWS', 'REST API design', 'Docker'],
    preferredSkills: ['Kubernetes', 'GraphQL', 'Redis', 'CI/CD pipelines']
  },
  {
    id: 'job_seed_dataplatform',
    title: 'Data Platform Engineer',
    company: 'Helios Freight',
    fileName: 'data-platform-engineer-jd.docx',
    sizeBytes: 186_368,
    uploadedAt: '2026-12-18T14:10:00.000Z',
    status: 'active',
    description:
      'Build the pipelines that move telemetry from 40,000 connected vehicles into our lakehouse. Batch and streaming, reliability first, and a clear on-call rotation.',
    requiredSkills: ['Python', 'Apache Spark', 'SQL', 'Airflow', 'Delta Lake'],
    preferredSkills: ['Databricks', 'Kafka', 'dbt', 'Azure']
  },
  {
    id: 'job_seed_frontend',
    title: 'Frontend Engineer',
    company: 'Meridian Health',
    fileName: 'frontend-engineer-jd.pdf',
    sizeBytes: 198_656,
    uploadedAt: '2026-12-22T11:02:00.000Z',
    status: 'active',
    description:
      'Craft the patient-facing web experience used across 300 clinics. Design-system driven, accessible by default, and shipped in small increments.',
    requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Automated testing', 'REST integration'],
    preferredSkills: ['Next.js', 'Web accessibility', 'Design systems', 'Storybook']
  }
]

// ---------- Fictional candidate profiles ----------

export interface CandidateProfile {
  name: string
  resumeFileName: string
  yearsExperience: number
  experienceSummary: string
  projectAlignment: string
  educationAlignment: string
  /** 0-1 fit used when generating the education score. */
  educationFit: number
  strengthsPool: string[]
  improvementsPool: string[]
  evidencePool: { claim: string; source: string }[]
}

export const CANDIDATE_PROFILES: CandidateProfile[] = [
  {
    name: 'Amara Osei',
    resumeFileName: 'amara-osei-resume.pdf',
    yearsExperience: 8,
    experienceSummary:
      'Eight years building API-first products in fintech and logistics, most recently leading a team of four on a payments platform processing 2M requests per day.',
    projectAlignment:
      'Led the migration of a monolith to service-oriented APIs — closely comparable to the platform work described in this role.',
    educationAlignment:
      'BSc Computer Science plus ongoing professional certifications; meets the stated qualification requirements.',
    educationFit: 0.85,
    strengthsPool: [
      'Deep TypeScript and Node.js production experience',
      'Strong API design and versioning discipline',
      'Comfortable owning services end-to-end, deploys to on-call',
      'Clear written communication in design documents'
    ],
    improvementsPool: [
      'Limited exposure to Kubernetes at scale',
      'Has not led cross-team initiatives yet'
    ],
    evidencePool: [
      { claim: 'Designed and shipped 14 public REST endpoints', source: 'Experience — Payments Platform (2023–2026)' },
      { claim: 'Reduced p95 API latency from 420 ms to 130 ms', source: 'Project highlight — Latency programme' },
      { claim: 'Ran PostgreSQL upgrades with zero-downtime cutovers', source: 'Experience — Ledger services' }
    ]
  },
  {
    name: 'Daniel Whitfield',
    resumeFileName: 'daniel-whitfield-resume.docx',
    yearsExperience: 6,
    experienceSummary:
      'Six years across backend and data engineering; happiest building pipelines but strong enough on services to cover both sides of the role.',
    projectAlignment:
      'Built an internal ETL toolkit adopted by three other teams — relevant, though not a direct match for customer-facing platform work.',
    educationAlignment:
      'BEng Software Engineering; equivalent to the qualifications listed.',
    educationFit: 0.75,
    strengthsPool: [
      'Broad Python and SQL foundation',
      'Practical Airflow and Spark experience',
      'Fast learner who ships incrementally'
    ],
    improvementsPool: [
      'Backend service ownership is lighter than the role requires',
      'Cloud experience is mostly single-provider',
      'Would benefit from clearer resume structure'
    ],
    evidencePool: [
      { claim: 'Maintained 40+ Airflow DAGs in production', source: 'Experience — Data platform (2022–2026)' },
      { claim: 'Migrated reporting warehouse to Delta Lake', source: 'Project highlight' }
    ]
  },
  {
    name: 'Priya Raghavan',
    resumeFileName: 'priya-raghavan-resume.pdf',
    yearsExperience: 10,
    experienceSummary:
      'Ten years in platform and infrastructure roles; recently focused on reliability and developer experience for a 60-engineer organisation.',
    projectAlignment:
      'Rebuilt CI/CD and observability for a high-traffic platform — strong overlap with the operational side of this role.',
    educationAlignment:
      'MSc Distributed Systems; exceeds the stated qualification requirements.',
    educationFit: 0.95,
    strengthsPool: [
      'Excellent systems and reliability background',
      'Strong AWS and container platform experience',
      'Mentors engineers and writes clear runbooks'
    ],
    improvementsPool: [
      'Product-facing API design is less prominent in recent work',
      'Resume emphasises infrastructure over application delivery'
    ],
    evidencePool: [
      { claim: 'Cut deploy time from 45 to 8 minutes', source: 'Project highlight — Delivery platform' },
      { claim: 'Owned Kubernetes clusters serving 300+ services', source: 'Experience — Infrastructure (2020–2026)' }
    ]
  },
  {
    name: 'Marcus Chen',
    resumeFileName: 'marcus-chen-resume.pdf',
    yearsExperience: 4,
    experienceSummary:
      'Four years in full-stack roles at two startups; broad exposure but depth still developing in several areas this role emphasises.',
    projectAlignment:
      'Shipped customer dashboards and internal tools end-to-end — adjacent to, but smaller than, the scope in this description.',
    educationAlignment:
      'Bootcamp graduate plus self-directed study; meets alternative-qualification route if offered.',
    educationFit: 0.55,
    strengthsPool: [
      'Ships quickly and owns features end-to-end',
      'Comfortable across frontend and backend',
      'Positive references on collaboration'
    ],
    improvementsPool: [
      'Limited experience operating services in production',
      'Database work has been mostly ORM-level',
      'Testing practice is present but light'
    ],
    evidencePool: [
      { claim: 'Built an onboarding flow used by 12,000 users', source: 'Experience — SaaS startup (2024–2026)' }
    ]
  },
  {
    name: 'Elena Vasquez',
    resumeFileName: 'elena-vasquez-resume.docx',
    yearsExperience: 7,
    experienceSummary:
      'Seven years focused on data infrastructure; combines Spark at scale with the orchestration discipline this role asks for.',
    projectAlignment:
      'Consolidated four regional pipelines into one governed platform — directly relevant to the consolidation goals in this job.',
    educationAlignment:
      'BSc Statistics with a data engineering minor; aligns well with the qualifications.',
    educationFit: 0.8,
    strengthsPool: [
      'Serious Spark and Delta Lake experience',
      'Strong SQL and data modelling',
      'Reliability-focused: SLOs and backfills done properly'
    ],
    improvementsPool: [
      'Streaming (Kafka) exposure is project-based rather than operational',
      'Limited Azure experience'
    ],
    evidencePool: [
      { claim: 'Ran Spark jobs processing 12 TB daily', source: 'Experience — Retail data platform' },
      { claim: 'Cut pipeline failure rate by 70% with data contracts', source: 'Project highlight' }
    ]
  },
  {
    name: 'Jonas Bergström',
    resumeFileName: 'jonas-bergstrom-resume.pdf',
    yearsExperience: 5,
    experienceSummary:
      'Five years in product engineering with a design-leaning frontend focus; strong craft, growing systems depth.',
    projectAlignment:
      'Owned a component library adopted across two products — directly relevant to the design-system goals in this role.',
    educationAlignment:
      'BSc Interaction Design; meets the qualification expectations.',
    educationFit: 0.7,
    strengthsPool: [
      'Excellent CSS and layout craft',
      'Accessibility awareness built into shipped work',
      'Pairs well with designers'
    ],
    improvementsPool: [
      'Automated testing experience is limited to smoke tests',
      'Has not worked on large-scale state management'
    ],
    evidencePool: [
      { claim: 'Rebuilt checkout UI lifting conversion 9%', source: 'Project highlight — Commerce' },
      { claim: 'Maintained a 40-component design library', source: 'Experience — Platform UI team' }
    ]
  },
  {
    name: 'Sofia Almeida',
    resumeFileName: 'sofia-almeida-resume.pdf',
    yearsExperience: 9,
    experienceSummary:
      'Nine years across backend and platform roles in healthcare and SaaS; calm, systematic, and strong on regulated environments.',
    projectAlignment:
      'Built audit-ready APIs for a clinical platform — very close to the responsibilities and constraints in this description.',
    educationAlignment:
      'MSc Software Engineering; exceeds the listed qualifications.',
    educationFit: 0.9,
    strengthsPool: [
      'Depth in both Node.js and JVM services',
      'Compliance-aware engineering practice',
      'Strong mentoring record'
    ],
    improvementsPool: [
      'GraphQL experience is limited',
      'Resume could surface impact metrics more prominently'
    ],
    evidencePool: [
      { claim: 'Designed FHIR-compliant APIs serving 500 clinics', source: 'Experience — Clinical platform' },
      { claim: 'Led SOC 2 readiness from the engineering side', source: 'Project highlight' }
    ]
  },
  {
    name: 'Rahul Menon',
    resumeFileName: 'rahul-menon-resume.pdf',
    yearsExperience: 3,
    experienceSummary:
      'Three years in junior backend roles; solid fundamentals and clear enthusiasm, but not yet at the seniority this role targets.',
    projectAlignment:
      'Contributed to service refactors under guidance — relevant experience, smaller scope.',
    educationAlignment:
      'BSc Computer Science; meets base qualifications.',
    educationFit: 0.65,
    strengthsPool: [
      'Good grounding in TypeScript and testing',
      'Reliable in delivery teams',
      'Eager reviewer feedback-taker'
    ],
    improvementsPool: [
      'No production ownership experience yet',
      'Cloud exposure is coursework-based',
      'Would grow into this role rather than hit the ground running'
    ],
    evidencePool: [
      { claim: 'Wrote integration tests adopted team-wide', source: 'Experience — SaaS (2024–2026)' }
    ]
  }
]

// ---------- Pool of fictional jobs for newly uploaded descriptions ----------

export interface NewJobTemplate {
  title: string
  company: string
  description: string
  requiredSkills: string[]
  preferredSkills: string[]
}

/** Used when a job description file is uploaded in demo mode. */
export const NEW_JOB_POOL: NewJobTemplate[] = [
  {
    title: 'Product Analyst',
    company: 'Larkspur Retail',
    description: 'Turn commerce data into decisions: forecasting, experimentation and reporting for category managers.',
    requiredSkills: ['SQL', 'Python', 'Experimentation', 'Dashboarding', 'Statistics'],
    preferredSkills: ['dbt', 'Looker', 'A/B testing platforms', 'Retail domain knowledge']
  },
  {
    title: 'Machine Learning Engineer',
    company: 'Cobalt Robotics',
    description: 'Take models from notebook to production: training pipelines, serving infrastructure and monitoring.',
    requiredSkills: ['Python', 'PyTorch', 'MLOps', 'Docker', 'Model serving'],
    preferredSkills: ['Kubernetes', 'Feature stores', 'LLM evaluation', 'ONNX']
  },
  {
    title: 'DevOps Engineer',
    company: 'Atlas Pay',
    description: 'Own delivery tooling, infrastructure and reliability for a payments platform operating 24/7.',
    requiredSkills: ['Linux', 'Terraform', 'AWS', 'CI/CD pipelines', 'Monitoring'],
    preferredSkills: ['Kubernetes', 'Incident management', 'Cost optimisation', 'Go']
  },
  {
    title: 'Integration Engineer',
    company: 'Verdant Logistics',
    description: 'Connect partner systems through robust APIs and event pipelines, with a strong reliability focus.',
    requiredSkills: ['REST APIs', 'Python', 'SQL', 'Message queues', 'Testing'],
    preferredSkills: ['Kafka', 'Webhooks', 'OAuth', 'Postman collections']
  }
]

// ---------- Seed history layout ----------

export interface SeedPlanEntry {
  jobId: string
  profileIndex: number
  daysAgo: number
  status: 'completed' | 'cancelled'
}

/**
 * Pre-populated history so every page has meaningful content on first load.
 * candidateIndex assigns each profile to at most one seed candidate.
 */
export const SEED_PLAN: SeedPlanEntry[] = [
  { jobId: 'job_seed_backend', profileIndex: 0, daysAgo: 13, status: 'completed' },
  { jobId: 'job_seed_backend', profileIndex: 2, daysAgo: 12, status: 'completed' },
  { jobId: 'job_seed_backend', profileIndex: 7, daysAgo: 11, status: 'cancelled' },
  { jobId: 'job_seed_dataplatform', profileIndex: 4, daysAgo: 9, status: 'completed' },
  { jobId: 'job_seed_dataplatform', profileIndex: 1, daysAgo: 8, status: 'completed' },
  { jobId: 'job_seed_frontend', profileIndex: 5, daysAgo: 5, status: 'completed' },
  { jobId: 'job_seed_frontend', profileIndex: 3, daysAgo: 4, status: 'completed' },
  { jobId: 'job_seed_frontend', profileIndex: 6, daysAgo: 2, status: 'completed' }
]