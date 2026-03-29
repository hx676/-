# AI Provider Guide (Final)

> This guide defines a unified way to manage API providers and model templates for PAICANVAS.
> Targets: BizyAir / ModelScope / SiliconFlow / Local ComfyUI

---

## 1. Goals

- Centralize API management (keys/URLs/proxy) in Provider layer.
- Keep model configuration independent from providers.
- Use template-driven requests for fast extension and low maintenance.
- Support async job polling in a unified way.
- Preserve PAICANVAS architectural boundaries (domains/services/stores/features).

---

## 2. Architecture Placement (PAICANVAS)

Recommended ownership by layer:

- `src/domains/ai/`  
  Schema, validators, template variable rules, pure helpers.

- `src/services/ai/`  
  ProviderRegistry, ModelRegistry, ModelLibrary, TemplateEngine, AsyncJobManager, Adapters.

- `src/stores/`  
  providerStore, modelStore, modelLibraryStore, apiStatusStore.

- `src/features/ai-config/`  
  Settings UI composition and orchestration.

---

## 3. Core Data Contracts

### 3.1 ProviderConfig
```json
{
  "id": "openai",
  "name": "OpenAI",
  "baseUrl": "https://ai.comfly.chat",
  "apiType": "openai",
  "apiKey": "",
  "useProxy": false,
  "forceAsync": false,
  "enabled": true,
  "extraHeaders": {}
}
```

### 3.2 ModelConfig
```json
{
  "id": "gpt-5-2",
  "providerId": "openai",
  "type": "Chat",
  "modelName": "gpt-5.2",
  "displayName": "GPT 5.2"
}
```

### 3.3 RequestTemplate
```json
{
  "enabled": true,
  "endpoint": "/v1/chat/completions",
  "method": "POST",
  "bodyType": "json",
  "headers": { "Content-Type": "application/json" },
  "body": {
    "model": "{{modelName}}",
    "messages": [{ "role": "user", "content": "{{prompt}}" }],
    "stream": false
  }
}
```

### 3.4 AsyncConfig
```json
{
  "enabled": true,
  "requestIdPaths": ["requestId", "request_id", "taskId"],
  "pollIntervalMs": 1500,
  "maxAttempts": 300,
  "statusRequest": {
    "endpoint": "/w/v1/webapp/task/openapi/detail",
    "method": "GET",
    "bodyType": "json",
    "query": { "requestId": "{{requestId}}" }
  },
  "statusPath": "data.status",
  "successValues": ["Success"],
  "failureValues": ["Failed", "Canceled"],
  "outputsRequest": {
    "endpoint": "/w/v1/webapp/task/openapi/outputs",
    "method": "GET",
    "bodyType": "json",
    "query": { "requestId": "{{requestId}}" }
  },
  "outputsPath": "data.outputs",
  "outputsUrlField": "object_url"
}
```

---

## 4. Template Variables & Input Rules

**Common variables**
- `{{modelName}}`, `{{prompt}}`, `{{ratio}}`, `{{size}}`, `{{resolution}}`, `{{seed:number}}`, `{{duration:number}}`
- `{{imageUrl1}}` ~ `{{imageUrl4}}`, `{{imageUrls.0}}`
- `{{provider.key}}`, `{{provider.baseUrl}}`

**Input rule**
- Param name/value contains `input` or `输入` -> auto renders input fields in UI.

---

## 5. Provider Playbooks

### 5.1 BizyAir
- Base URL: `https://api.bizyair.cn`
- Use Task async flow with `detail/outputs` polling.
- Header: `X-Bizyair-Task-Async: enable`

### 5.2 ModelScope
- OpenAI-compatible API recommended for unified integration.
- Base URL: `https://api-inference.modelscope.cn`
- apiType: `openai`

### 5.3 SiliconFlow
- OpenAI-compatible API.
- Base URL: `https://api.siliconflow.cn`
- apiType: `openai`

### 5.4 Local ComfyUI
- Use local receiver: `http://127.0.0.1:9527`
- apiType: `openai`
- `useProxy = true` to handle CORS and caching.

---

## 6. Local Receiver & Middleware

Local receiver features:
- `/proxy` for CORS-safe forwarding.
- Local cache of generated assets.
- ComfyUI middleware compatibility with BizyAir task API.

Key endpoints:
- `GET /comfy/apps`  -> list workflow apps.
- `POST /comfy/queue` -> submit generation.
- `GET /w/v1/webapp/task/openapi/detail?requestId=...`
- `GET /w/v1/webapp/task/openapi/outputs?requestId=...`

Proxy allowlist in `tapnow-local-config.json`:
- `api-inference.modelscope.cn`
- `api.siliconflow.cn`
- `api.openai.com`, `generativelanguage.googleapis.com`, etc.

---

## 7. ComfyUI Workflow Preparation

1. ComfyUI DevMode -> Export API JSON.
2. Create folder: `localserver/workflows/<app_id>/`.
3. Save as `template.json`.
4. Run:
   - `localserver/workflows/prepare_workflow_templates.bat`
5. Script generates `meta.json` with auto param mapping.

---

## 8. Testing Checklist

- Local receiver:
  ```bash
  curl http://127.0.0.1:9527/ping
  curl http://127.0.0.1:9527/comfy/apps
  ```
- Task flow:
  - Create -> get `requestId`
  - Detail -> confirm status
  - Outputs -> verify `object_url`

---

## 9. Security Notes

- Store API keys only in Provider layer.
- Do not enable wildcard proxy allowlist unless necessary.
- Use separate provider entries for local vs cloud.

---

## 10. References

- `Tapnow-Studio-PP-3.8.4/model-template-readme.md`
- `Tapnow-Studio-PP-3.8.4/localserver/LocalServer_README.md`
- `Tapnow-Studio-PP-3.8.4/localserver/Middleware_README-ComfyUI.md`

