# Cost policy

Existing Google AI Pro confirmed; ElevenLabs Starter assumed and key created. No verified account usage or live API cost yet. Track subscription allocation separately from marginal API costs, credits, rendering, storage and egress. Record actual versus estimated cost, original currency, exchange rate and timestamp. Track failed generations and retries. Require owner approval for paid services and live generation; default automated spending disabled until budget is configured. Future per-channel monthly and per-job limits, reservations before calls and reconciliation after calls. No financial forecasts presented as actuals.

## P0.4 controls and usage semantics

Generation defaults off. It requires a separate local token, explicit server enable flag and per-generation UI confirmation. The default maximum is 500 normalized Unicode characters, configurable to 1–5000 and further limited by the selected model. One generation runs at a time. No automatic paid retries, page-load synthesis, queued generations or background spending exists. The application does not enforce a monetary monthly budget; provider-side key credit quotas remain a useful independent bound.

Estimated credits are computed only from returned `model_rates.character_cost_multiplier × cost_discount_multiplier × normalized character count`, rounded up, and only for premade voices without a possible custom rate. Unknown rates or voice surcharges are unavailable, never zero. This is an estimate, not a quote, an exchange rate, subscription allocation or final charge; text normalization and account/provider pricing can differ.

The optional response header `character-cost` is stored separately as provider-reported character cost. Missing headers remain null/unavailable. Subscription legacy `character_count` and `character_limit` fields produce an account-wide snapshot with timestamp and a derived included balance; this is not a per-key quota, money amount, overage allowance or proof of immediate settlement. Provider dashboard/billing remains authoritative.

Every paid attempt records model, character count, timestamp, state and provider usage when available, without script text, credentials or raw upstream errors. A timeout/connection/storage failure after dispatch may still incur a charge; the durable ledger blocks accidental repeats. Definite failures also remain conservatively blocked for identical inputs. Costs of live owner tests have not been measured: no real provider requests were made here.

## P0.5 OpenAI controls — source/date 2026-11-29

Default [GPT-6.1 Terra official pricing](https://developers.openai.com/api/docs/models/gpt-6.1-terra): standard input USD 1/million, output USD 5/million; documented cache writes may be USD 2.50/million. Default `inputReservationMultiplier=2.5` covers that input ceiling. No tools, regional endpoint, long-context request or priority tier is enabled. Default max input 16000/output 6000 reserves `(16000×1×2.5 + 6000×5)/1e6 = USD 0.07` before dispatch. Monthly local UTC budget defaults USD 1; per-request ceiling USD 0.10. Generation remains disabled until owner enablement and explicit confirmation.

`OPENAI_PRICING_JSON` configures allowlisted models with positive input/output USD rates, input reservation multiplier (1–10, custom default 3), official HTTPS source and date. Missing/invalid/>90-day-old/future pricing blocks paid requests. Rates are operator-maintained; account discounts, currency, taxes and actual invoices are not known. No API balance or ChatGPT allowance is invented.

Provider input/output token counts are actual reported usage units, not actual billing amounts. Reconciliation uses the same conservative pricing ceiling; if usage is absent/unknown, keep the full reservation. Wrong-model/token-ceiling breaches fail closed and block further generation pending owner review. Retries/failed requests also count conservatively when billing is uncertain. Persistent UUID/fingerprint records and a shared disk lock prevent concurrent overcommit/repeats; never reset the ledger to bypass controls. These limits do not replace provider-side project/key quotas or billing review.

P0.4 owner-reported synthesis is sufficient to proceed, but exact ElevenLabs credits/costs remain unverified. No paid ElevenLabs repeat or OpenAI call is performed for P0.5 automation/implementation.

## P0.6 Flow versus API — 2026-11-29

Assisted mode adds no direct API spend. Manual generation in Flow consumes the owner's existing subscription credits; Content Studio neither authorizes those external requests nor enforces their spend. Check Flow's own controls/account. [Official rates](https://support.google.com/flow/answer/16526234): non-Ultra Veo 3.1 Lite 10 credits per 4/6/8-second output; Omni Flash 1.2 at 360p 1 credit/s through 10s then 2/extra second; 720p 3 then 6. Output count matters: one external request may create multiple charged generations. See [feasibility](GOOGLE_VIDEO.md) for capabilities and retirements.

`FLOW_PRICING_JSON` optionally replaces all estimate rates with an array of `{model,flat,perSecond,extraAfter10,source,date}`. Example default Lite row: `{"model":"Veo 3.1 Lite","flat":10,"perSecond":0,"extraAfter10":0,"source":"https://support.google.com/flow/answer/16526234","date":"2026-11-29"}`. Use a JSON array in the ignored API env. Unknown/unsupported duration, invalid source/date or pricing older than 90 days shows estimate unavailable. These are **non-Ultra subscription credit estimates**, not actual billing or API reservations.

Manual usage records keep estimates and owner-confirmed credits separately. Summaries count confirmed values once, with unconfirmed estimates separate; missing data stays unavailable. Optional manually entered balance is an independent timestamped snapshot, not live or automatically reconciled. Entries describe manual activity, not API operation status or provider-reported usage. No credit/USD conversion, invented balance or subscription double-counting.

Per-production overview shows OpenAI conservative estimated/reserved USD, observed ElevenLabs known estimated credits and reported character-cost units (unknown estimates identified), and Flow manual/estimated credits. No combined dollar bill is invented; tax, plan allocation, unobserved/older voice attempts and discounts remain unknown. Existing voice read history is capped at 100 attempts/channel, so this is not an exhaustive accounting ledger.

Direct video API is unavailable: no Google USD reservations or charges exist. A configured key does not authorize spending; `GOOGLE_VIDEO_ENABLE_GENERATION=true` fails startup. Missing/stale API pricing can never be bypassed because no dispatch path exists. Any future supported adapter requires independently dated pricing, request/monthly caps, persistent reservations, explicit consent, operation reconciliation and no paid retries before enabling. No paid live calls were made for P0.6.
