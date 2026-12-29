/**
 * Deterministic demo-result generation.
 *
 * Given the same seed (candidate id), the same job always produces the
 * same fictional analysis. This keeps the demo consistent across
 * navigations and reloads.
 */

import type {
  AnalysisResult,
  Job,
  ScoreBreakdown,
  SkillEvidence,
  SkillMatch
} from '../../types'
import type { CandidateProfile } from './data'

// ---------- Seeded RNG ----------

function hashString(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- Result generation ----------

function coverage(matches: SkillMatch[]): number {
  if (matches.length === 0) return 0
  const total = matches.reduce(
    (sum, m) => sum + (m.status === 'demonstrated' ? 100 : m.status === 'related' ? 55 : 0),
    0
  )
  return Math.round(total / matches.length)
}

function interpret(score: number): string {
  if (score >= 75) {
    return 'Strong alignment with the requirements of this role. The evidence found in the resume covers most required skills and the experience level matches the seniority described.'
  }
  if (score >= 55) {
    return 'Good overall alignment. The resume demonstrates several required skills clearly, with some gaps that are worth probing in a conversation.'
  }
  if (score >= 40) {
    return 'Partial alignment. Some required areas are supported by resume evidence while others are not demonstrated — treat this as a signal to investigate further, not a verdict.'
  }
  return 'Limited alignment on the evidence available in the resume. Several required areas show no supporting evidence, which may reflect resume quality rather than capability.'
}

const DEMONSTRATED_EVIDENCE = [
  'Listed with concrete project context in the experience section',
  'Named in a recent role with measurable outcome',
  'Covered by a dedicated resume bullet with specifics'
]

const RELATED_EVIDENCE = [
  'A related technology appears in the resume, but not this skill directly',
  'Adjacent experience found — the skill itself is not named',
  'Indirect evidence through similar tooling'
]

export function generateAnalysisResult(
  job: Job,
  seed: string,
  profile: CandidateProfile
): AnalysisResult {
  const rand = mulberry32(hashString(seed))
  const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]
  const pickMany = <T>(arr: T[], count: number): T[] => {
    const copy = [...arr]
    const out: T[] = []
    while (out.length < count && copy.length > 0) {
      out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0] as T)
    }
    return out
  }

  // Skills
  const skills: SkillMatch[] = []
  for (const skill of job.requiredSkills) {
    const r = rand()
    const status: SkillEvidence = r < 0.55 ? 'demonstrated' : r < 0.75 ? 'related' : 'not_demonstrated'
    skills.push({
      skill,
      required: true,
      status,
      evidence:
        status === 'demonstrated' ? pick(DEMONSTRATED_EVIDENCE) : status === 'related' ? pick(RELATED_EVIDENCE) : null
    })
  }
  for (const skill of job.preferredSkills) {
    const r = rand()
    const status: SkillEvidence = r < 0.4 ? 'demonstrated' : r < 0.62 ? 'related' : 'not_demonstrated'
    skills.push({
      skill,
      required: false,
      status,
      evidence:
        status === 'demonstrated' ? pick(DEMONSTRATED_EVIDENCE) : status === 'related' ? pick(RELATED_EVIDENCE) : null
    })
  }

  const requiredMatches = skills.filter((s) => s.required)
  const preferredMatches = skills.filter((s) => !s.required)

  const breakdown: ScoreBreakdown = {
    requiredSkills: coverage(requiredMatches),
    preferredSkills: coverage(preferredMatches),
    relevantExperience: Math.round(40 + rand() * 55),
    projectRelevance: Math.round(35 + rand() * 60),
    education: Math.round(profile.educationFit * 100)
  }

  const overallScore = Math.round(
    breakdown.requiredSkills * 0.35 +
      breakdown.preferredSkills * 0.15 +
      breakdown.relevantExperience * 0.25 +
      breakdown.projectRelevance * 0.15 +
      breakdown.education * 0.1
  )

  const missingRequired = requiredMatches
    .filter((s) => s.status !== 'demonstrated')
    .map((s) => s.skill)

  const recommendations: string[] = []
  for (const skill of missingRequired.slice(0, 3)) {
    recommendations.push(
      `Ask about ${skill} directly — the resume shows no evidence of it, which does not mean the candidate lacks it.`
    )
  }
  recommendations.push(
    'Use this report as a discussion guide: probe the flagged gaps in a screening call before drawing conclusions.'
  )

  return {
    overallScore,
    interpretation: interpret(overallScore),
    breakdown,
    skills,
    relevantExperience: {
      years: profile.yearsExperience,
      summary: profile.experienceSummary,
      alignment:
        profile.yearsExperience >= 7
          ? 'Experience level is at or above the seniority this role describes.'
          : profile.yearsExperience >= 5
            ? 'Experience level is close to what the role describes.'
            : 'Experience level is below what the role describes — assess growth potential.'
    },
    projectAlignment: profile.projectAlignment,
    educationAlignment: profile.educationAlignment,
    strengths: pickMany(profile.strengthsPool, Math.min(3, profile.strengthsPool.length)),
    improvements: pickMany(profile.improvementsPool, Math.min(3, profile.improvementsPool.length)),
    evidence: pickMany(profile.evidencePool, Math.min(3, profile.evidencePool.length)),
    recommendations,
    isMockData: true
  }
}