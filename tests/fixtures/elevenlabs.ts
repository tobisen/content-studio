import { readFileSync } from 'node:fs'
export const apiKey = 'test-provider-key-never-real'
export const localToken = 'test-local-access-token-32-chars-minimum'
export const privateScript = 'A private narration that must never appear in logs or history.'
export const modelResponse = [
  {
    model_id: 'eleven_multilingual_v2',
    name: 'Multilingual v2',
    can_do_text_to_speech: true,
    can_use_style: true,
    can_use_speaker_boost: true,
    maximum_text_length_per_request: 10000,
    model_rates: { character_cost_multiplier: 1, cost_discount_multiplier: 1 },
  },
  { model_id: 'eleven_v3', name: 'Eleven v3', can_do_text_to_speech: true },
  { model_id: 'eleven_v4', name: 'Eleven v4', can_do_text_to_speech: true },
  { model_id: 'not_tts', can_do_text_to_speech: false },
]
export const voicesResponse = {
  voices: [
    {
      voice_id: 'voice_test',
      name: 'Sample narrator',
      category: 'premade',
      private_upstream_field: 'sensitive-not-for-browser',
    },
  ],
  has_more: false,
  next_page_token: null,
}
export const subscriptionResponse = {
  tier: 'starter',
  character_count: 40,
  character_limit: 1000,
  email: 'private@example.test',
  open_invoices: [{ payment: 'sensitive-billing' }],
}
export const silence = readFileSync(new URL('./silence.mp3', import.meta.url))
export const jsonResponse = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
export function mockElevenLabs(
  url: string | URL | Request,
  _options?: RequestInit,
): Promise<Response> {
  void _options
  const path = String(url)
  if (path.includes('/text-to-speech/'))
    return Promise.resolve(
      new Response(silence, { headers: { 'content-type': 'audio/mpeg', 'character-cost': '27' } }),
    )
  if (path.includes('/v1/models')) return Promise.resolve(jsonResponse(modelResponse))
  if (path.includes('/v2/voices')) return Promise.resolve(jsonResponse(voicesResponse))
  if (path.includes('/v1/user/subscription'))
    return Promise.resolve(jsonResponse(subscriptionResponse))
  throw new Error('Unexpected mocked URL')
}
