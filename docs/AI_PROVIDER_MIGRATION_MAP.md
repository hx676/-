# AI Provider Migration Map (Final)

> Mapping from current PAICANVAS ApiConfig to new Provider/Model/ModelLibrary structure.

---

## 1. Migration Rules

- `apiConfigs[].key/url` -> move into ProviderConfig (`apiKey` / `baseUrl`).
- `apiConfigs[].provider` -> ProviderConfig.name (display only).
- `apiConfigs[].modelName` -> ModelConfig.modelName.
- `apiConfigs[].id` -> ModelConfig.id.
- `apiConfigs[].type` -> ModelConfig.type.
- `apiConfigs[].durations` -> ModelConfig.durations.
- Special cases (deprecated IDs) -> mark as hidden or remove.

---

## 2. Default Model Mapping (Current -> New)

| Current ID    | Provider Name (Display) | ProviderId | ModelName            | Type  | BaseURL                    |
| ------------- | ----------------------- | ---------- | -------------------- | ----- | -------------------------- |
| gemini-3-pro  | Gemini 3 Pro            | google     | gemini-3-pro-preview | Chat  | https://ai.comfly.chat     |
| gpt-5-1       | GPT 5.1                 | openai     | gpt-5.1              | Chat  | https://ai.comfly.chat     |
| gpt-5-2       | GPT 5.2                 | openai     | gpt-5.2              | Chat  | https://ai.comfly.chat     |
| deepseek-v3   | DeepSeek V3             | deepseek   | deepseek-v3-1-250821 | Chat  | https://ai.comfly.chat     |
| gpt-4o        | GPT-4o                  | openai     | gpt-4o               | Chat  | https://ai.comfly.chat     |
| nano-banana   | Nano Banana             | openai     | nano-banana          | Image | https://ai.comfly.chat     |
| nano-banana-2 | Nano Banana 2           | openai     | nano-banana-2        | Image | https://ai.comfly.chat     |
| gpt-image     | GPT-4o Image            | openai     | gpt-4o-image         | Image | https://ai.comfly.chat     |
| gpt-image-1.5 | GPT Image 1.5           | openai     | gpt-image-1.5        | Image | https://ai.comfly.chat     |
| flux-kontext  | Flux Kontext            | openai     | flux-kontext-pro     | Image | https://ai.comfly.chat     |
| mj-v6         | Midjourney              | midjourney | MJ V6                | Image | https://api.midjourney.com |
| jimeng-4.5    | Jimeng 4.5              | jimeng     | jimeng-4.5           | Image | http://localhost:5100      |
| jimeng-4.1    | Jimeng 4.1              | jimeng     | jimeng-4.1           | Image | http://localhost:5100      |
| jimeng-3.1    | Jimeng 3.1              | jimeng     | jimeng-3.1           | Image | http://localhost:5100      |
| sora-2        | Sora 2                  | openai     | sora-2               | Video | https://ai.comfly.chat     |
| sora-2-pro    | Sora 2 Pro              | openai     | sora-2-pro           | Video | https://ai.comfly.chat     |
| google-veo3   | Google Veo 3            | veo        | veo3.1-components    | Video | https://ai.t8star.cn       |
| google-veo3.1 | Google Veo 3.1          | veo        | veo3.1               | Video | https://ai.comfly.chat     |
| grok-3        | Grok3 Video             | grok       | grok-video-3         | Video | https://ai.comfly.chat     |

---

## 3. Provider Defaults (Suggested)

```json
[
  { "id": "openai", "name": "OpenAI", "baseUrl": "https://ai.comfly.chat", "apiType": "openai" },
  {
    "id": "google",
    "name": "Google/Gemini",
    "baseUrl": "https://ai.comfly.chat",
    "apiType": "openai"
  },
  {
    "id": "deepseek",
    "name": "DeepSeek",
    "baseUrl": "https://ai.comfly.chat",
    "apiType": "openai"
  },
  {
    "id": "midjourney",
    "name": "Midjourney",
    "baseUrl": "https://api.midjourney.com",
    "apiType": "openai"
  },
  { "id": "jimeng", "name": "Jimeng", "baseUrl": "http://localhost:5100", "apiType": "openai" },
  { "id": "veo", "name": "Veo", "baseUrl": "https://ai.comfly.chat", "apiType": "openai" },
  { "id": "grok", "name": "Grok", "baseUrl": "https://ai.comfly.chat", "apiType": "openai" }
]
```

---

## 4. Deprecated / Hidden Model IDs

Use these as hidden entries or remove after migration:

```json
["gemini-image", "qwen-image", "doubao-seedream", "jimeng", "hailuo-02", "kling-v1-6", "wan-2.5"]
```

---

## 5. Notes

- If multiple models share the same baseUrl + key, keep them under one provider.
- If a model needs unique auth, split into separate provider entries.
- For legacy data, keep `apiConfigs` as backup snapshot before migration.
