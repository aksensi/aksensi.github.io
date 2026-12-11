# API contract

Same-origin /api/* is proxied by Pages Functions to a private service-bound Worker. Public Worker endpoints are disabled. All POST bodies require application/json, <=8192 UTF-8 bytes and only the documented fields. Browser-supplied roles, history, sources, model settings and system prompts are rejected.

- GET /api/health: {status:"ok"}; no provider, configuration or counters exposed.
- GET /api/status: {liveAI:boolean}; coarse availability only. Requires no provider call. Region eligibility is checked for live POSTs.
- POST /api/session: {turnstileToken:string, adultConfirmed:true}. Verifies the token, hostname, action portfolio-chat, timestamp and replay claim; returns {status:"verified",expiresIn:1800} and an HttpOnly cookie.
- POST /api/chat: {message:string,requestId:UUID}. Requires verified cookie and Origin. Returns status, requestId, answer, sources [{id,title,url}], suggestedQuestions, responseType and a public topic ID. Generated status is answered/out_of_scope/insufficient_information/clarification_required/restricted. responseType is curated/generated/fallback; cached is reserved for a future reviewed implementation.
- POST /api/reset: {}. Authenticated; clears server topic only. Does not reset counters. Added so browser reset cannot leave stale server context.

Limits: 1000 message characters, 5 dispatched requests/session/day, 15/IP/day, 3/IP/minute, 1 concurrent/session, 2 globally. Global requests/day, requests/minute, tokens/minute and daily reserved tokens come from verified configuration; absent/invalid values disable inference. Cheap gateway limits are 10/IP/minute, 100/IP/day, 120 globally/minute, 4000 globally/day.

Errors are {status:"error",requestId,error:{code,message}}. HTTP 400 invalid, 401 session expired/missing, 403 forbidden/challenge/region, 404 unknown route, 405 wrong method, 409 duplicate, 413 oversized, 415 content type, 429 rate/quota, 503 disabled/unavailable, 504 timeout. 429 includes Retry-After 60 seconds. Daily-quota UI says to use quick questions rather than repeatedly retrying. No provider error body is exposed.

Idempotency is per verified session + requestId, retained <=48h. A duplicate generation request is rejected; it does not dispatch again. Local/curated answers do not consume inference capacity. Failed dispatched requests remain charged to application limits; only concurrency is released. No automatic retries occur.
