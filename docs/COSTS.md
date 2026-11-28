# Cost policy

Existing Google AI Pro confirmed; ElevenLabs Starter assumed and key created. No verified account usage or live API cost yet. Track subscription allocation separately from marginal API costs, credits, rendering, storage and egress. Record actual versus estimated cost, original currency, exchange rate and timestamp. Track failed generations and retries. Require owner approval for paid services and live generation; default automated spending disabled until budget is configured. Future per-channel monthly and per-job limits, reservations before calls and reconciliation after calls. No financial forecasts presented as actuals.

## P0.4 controls and usage semantics

Generation defaults off. It requires a separate local token, explicit server enable flag and per-generation UI confirmation. The default maximum is 500 normalized Unicode characters, configurable to 1–5000 and further limited by the selected model. One generation runs at a time. No automatic paid retries, page-load synthesis, queued generations or background spending exists. The application does not enforce a monetary monthly budget; provider-side key credit quotas remain a useful independent bound.

Estimated credits are computed only from returned `model_rates.character_cost_multiplier × cost_discount_multiplier × normalized character count`, rounded up, and only for premade voices without a possible custom rate. Unknown rates or voice surcharges are unavailable, never zero. This is an estimate, not a quote, an exchange rate, subscription allocation or final charge; text normalization and account/provider pricing can differ.

The optional response header `character-cost` is stored separately as provider-reported character cost. Missing headers remain null/unavailable. Subscription legacy `character_count` and `character_limit` fields produce an account-wide snapshot with timestamp and a derived included balance; this is not a per-key quota, money amount, overage allowance or proof of immediate settlement. Provider dashboard/billing remains authoritative.

Every paid attempt records model, character count, timestamp, state and provider usage when available, without script text, credentials or raw upstream errors. A timeout/connection/storage failure after dispatch may still incur a charge; the durable ledger blocks accidental repeats. Definite failures also remain conservatively blocked for identical inputs. Costs of live owner tests have not been measured: no real provider requests were made here.
