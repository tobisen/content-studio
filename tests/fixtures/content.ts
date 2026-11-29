import type { ContentBrief, ProductionPackage } from '../../packages/core/src/index'
export const contentBrief: ContentBrief = {
  idea: 'A responsible ocean story',
  language: 'English',
  tone: 'Cinematic nature documentary',
  platform: 'Both',
  durationSeconds: 45,
  style: 'Strong hook and engaging visuals',
  instructions: 'Flag factual claims.',
  format: '9:16',
}
const segments = [
  'What makes the ocean feel like another world? Beneath the moving surface, light and shadow create landscapes that change with every wave. Imagine drifting slowly through this blue frontier.',
  'Now look closer at the textures around you. A trail of bubbles rises past the camera, while distant shapes become part of a larger story. Every shot invites another question.',
  'Our journey ends where it began, at the surface. Keep your curiosity alive, and check the science behind every claim before sharing it. The next story is waiting to be discovered.',
]
export const samplePackage: ProductionPackage = {
  concept: {
    workingTitle: 'A world beneath the waves',
    summary: 'A short ocean story',
    targetAudience: 'Curious nature viewers',
    storytellingAngle: 'A journey from surface to depth',
    openingHook: 'What makes the ocean feel like another world?',
  },
  narration: { script: segments.join(' '), style: 'Calm cinematic narration' },
  scenes: segments.map((n, i) => ({
    number: i + 1,
    title: `Ocean scene ${i + 1}`,
    visualDescription: 'Underwater documentary scene',
    narrationSegment: n,
    durationSeconds: 15,
    videoPrompt: 'Vertical 9:16 underwater documentary shot, natural light, no text.',
    imagePrompt: 'A cinematic underwater still, vertical 9:16.',
    cameraMovement: 'Slow forward tracking',
    transition: 'Gentle cut',
  })),
  publishing: {
    youtubeTitle: 'A world beneath the waves',
    youtubeDescription: 'A short ocean exploration.',
    instagramCaption: 'Look beneath the surface.',
    hashtags: ['#Ocean'],
    searchKeywords: ['ocean documentary'],
    thumbnailConcept: 'Light rays beneath a wave',
  },
  quality: {
    claimsToVerify: ['Verify any location/species identification before publication.'],
    uncertainties: ['Visual plans do not establish scientific facts.'],
    checks: ['Check facts, footage rights, narration timing and captions.'],
  },
}
export function openaiEnvelope(overrides: Record<string, unknown> = {}) {
  return {
    status: 'completed',
    model: 'gpt-6.1-terra',
    usage: { input_tokens: 2000, output_tokens: 1500 },
    output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(samplePackage) }] },
    ],
    ...overrides,
  }
}
export const openaiJson = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
