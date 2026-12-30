# MARKA × ZION AI Core

Independent, reusable AI infrastructure for ZION, MARKA, and future products.

## Non-negotiable architecture

The AI Core is a separate service. It **never connects directly to ZION or MARKA databases**.

Integration is:

`Product API → AI Core HTTPS API → governed tools / knowledge / model providers`

ZION and MARKA remain the source of truth for their own domains.

## Current production foundation

- **AI Gateway** — versioned HTTP boundary under `/api/v1/ai`.
- **Security** — API authentication boundary that fails closed in production when credentials are not configured.
- **Request governance** — correlation IDs, input-size limits, supported-space/operation validation.
- **Audit** — accepted AI requests produce structured audit events.
- **Model layer** — provider contract and registry; provider choice is replaceable.
- **Knowledge/RAG boundary** — typed provider contract isolated from the gateway.
- **Memory boundary** — typed store contract isolated from the gateway.
- **Tool engine** — typed tools with ZION/MARKA space isolation and READ/WRITE/SENSITIVE_WRITE permissions.
- **Observability boundary** — reserved for metrics, tracing, structured logs and operational telemetry.

## Product-space model

ZION and MARKA are the first registered spaces, not architectural limits.

The AI Core is designed as a **multi-product / multi-tenant platform**. New internal products, future company projects, and eventually external customers can register their own isolated AI space without changing the public AI Core contract.

Each space can define its own connectors, tools, knowledge sources, memory policies, model-routing policy and permissions. Cross-space access is never implicit.

This makes the core suitable for a future commercial offering: the same infrastructure can power our products and, behind strict tenant isolation and billing/quotas, potentially serve third-party products.

## Financial and operational safety

MARKA financial truth remains inside MARKA deterministic services. The AI Core must call authorized MARKA APIs/tools and must never calculate or mutate financial truth as an independent source of record.

Likewise, ZION AI must rely on authorized ZION knowledge and product APIs for doctrine, governance, policy and other authoritative information.

## Provider strategy

The public AI Core contract is provider-neutral. Model/provider selection can change without requiring ZION or MARKA clients to change their integration contract.

The production adapter supports three explicit modes:

- `cloudflare-workers-ai`: direct Cloudflare Workers AI inference.
- `vercel-ai-gateway`: OpenAI-compatible Chat Completions through Vercel AI Gateway, authenticated with Vercel OIDC or a dedicated Gateway key.
- `openai-compatible`: a separately configured OpenAI-compatible endpoint over HTTPS.

For Vercel AI Gateway mode, configure `AI_MODEL` with the primary `provider/model-id`. Optionally configure `AI_MODEL_FALLBACKS` as a comma-separated list of up to four additional `provider/model-id` values. The adapter passes these as Gateway model fallbacks, keeps the zero-data-retention routing option enabled, and records the model returned by the Gateway so fallback use is observable.

This model-neutral route can connect to supported OpenAI (GPT/ChatGPT), Anthropic (Claude), Google (Gemini), and Perplexity models when the selected model is present in the current Gateway catalog and supports Chat Completions/text generation. A provider name alone is not enough: check each model's supported capabilities and account eligibility before configuring it. Decision-only models are not valid substitutes for a conversational model.

Example configuration (replace the IDs with currently available, eligible model IDs from the Gateway catalog):

```dotenv
AI_PROVIDER=vercel-ai-gateway
AI_MODEL=provider/primary-chat-model
AI_MODEL_FALLBACKS=provider/backup-chat-model,provider/second-backup-chat-model
```

Fallbacks are disabled when `AI_MODEL_FALLBACKS` is unset. They are only applied in Vercel AI Gateway mode; they do not silently redirect Cloudflare or custom OpenAI-compatible traffic. Model-provider usage may incur provider charges. Do not enable a paid provider or change the production provider mode without explicit approval and a verified budget.

No model is trained from scratch in this foundation. Model selection, RAG, memory, tools, permissions and evaluation will be introduced behind stable interfaces.

## Configuration

Copy `.env.example` to the deployment environment. In production, `AI_CORE_API_KEY` must be configured.

## Next engineering layers

1. Provider adapter + current model routing configuration. **Implemented:** Vercel AI Gateway adapter with configurable model, bounded timeout and optional cross-model fallbacks.
2. Product connector framework for ZION and MARKA HTTPS APIs.
3. Persistent memory and knowledge adapters.
4. Idempotency and durable tool execution.
5. Human approval workflow for sensitive writes.
6. Evaluation, tracing, cost/latency telemetry and policy enforcement.
7. Queue/worker execution for long-running operations.

## Production V1 layers now implemented

- Multi-product and multi-tenant space registry with PostgreSQL persistence.
- Signed inbound product context; production never trusts tenant/user/role fields from request bodies.
- Durable PostgreSQL audit, idempotency, approvals, usage, quotas, memory, knowledge and jobs.
- Governed READ / WRITE / SENSITIVE_WRITE tools with schema boundaries.
- Multi-step agent orchestration with a hard step ceiling and deterministic tool idempotency.
- Sensitive agent actions stop for human approval instead of executing autonomously.
- Tenant-scoped PostgreSQL RAG and persistent memory with untrusted-context rules.
- HTTPS product connectors with operation allowlists, response limits and SSRF protections.
- Durable queue/worker with atomic claims, retry backoff, dead-letter state and lease recovery.
- Evaluation harness for controlled model regression cases.
- Production HTTP hardening, readiness checks and Node 24 CI build gate.

The core is designed to be reusable by ZION, MARKA and future products without changing its public architecture. Product-specific truth remains outside the AI Core.

## Privileged quota policy

Standard signed product contexts remain subject to per-tenant and platform-wide request/token quotas. A signed context with `accessLevel: OWNER` is exempt from those usage quotas only when its issuer is explicitly listed in `AI_OWNER_CONTEXT_ISSUERS`. The default example allows `platform-identity` and `marka-api`; production configuration must be updated deliberately to match the trusted issuers actually deployed.

Owner context is never accepted from request-body fields. It is derived from the HMAC-signed product context and verified against the allowlisted issuer. Usage audit events continue to be written for owner requests. Sensitive writes still require the existing human approval workflow; OWNER does not disable that control.
