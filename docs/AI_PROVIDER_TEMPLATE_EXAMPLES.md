# AI Provider Template Examples (Final)

> Common template examples for BizyAir / ModelScope / SiliconFlow / Local ComfyUI.
> Use these as importable JSON snippets for ModelLibrary and Providers.

---

## 1. Base Request Templates (OpenAI-compatible)

### Chat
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

### Image
```json
{
  "enabled": true,
  "endpoint": "/v1/images/generations",
  "method": "POST",
  "bodyType": "json",
  "headers": { "Content-Type": "application/json" },
  "body": {
    "model": "{{modelName}}",
    "prompt": "{{prompt}}",
    "n": 1,
    "size": "{{size}}"
  }
}
```

### Video
```json
{
  "enabled": true,
  "endpoint": "/v1/videos/generations",
  "method": "POST",
  "bodyType": "json",
  "headers": { "Content-Type": "application/json" },
  "body": {
    "model": "{{modelName}}",
    "prompt": "{{prompt}}",
    "duration": "{{duration:number}}",
    "ratio": "{{ratio}}",
    "resolution": "{{resolution}}"
  }
}
```

---

## 2. BizyAir Templates

### BizyAir App (AI App)
```json
{
  "enabled": true,
  "endpoint": "/w/v1/webapp/task/openapi/create",
  "method": "POST",
  "bodyType": "raw",
  "headers": {
    "Content-Type": "application/json",
    "Authorization": "Bearer {{provider.key}}",
    "X-Bizyair-Task-Async": "enable"
  },
  "body": {
    "web_app_id": "{{bizyairWebAppId:number}}",
    "suppress_preview_output": false,
    "input_values": {
      "45:JjkText.text": "{{prompt}}",
      "4:KSampler.steps": "{{bizyairSteps:number}}",
      "36:EmptySD3LatentImage.width": "{{bizyairWidth:number}}",
      "36:EmptySD3LatentImage.height": "{{bizyairHeight:number}}"
    }
  }
}
```

### BizyAir Workflow
```json
{
  "enabled": true,
  "endpoint": "/w/v1/webapp/task/openapi/create",
  "method": "POST",
  "bodyType": "raw",
  "headers": {
    "Content-Type": "application/json",
    "Authorization": "Bearer {{provider.key}}",
    "X-Bizyair-Task-Async": "enable"
  },
  "body": {
    "web_app_id": "{{bizyairWebAppId:number}}",
    "suppress_preview_output": false,
    "input_values": {
      "431:LoadImage.image": "{{imageUrl1}}",
      "430:LoadImage.image": "{{imageUrl2}}",
      "587:BizyAir_NanoBananaPro.prompt": "{{prompt}}",
      "587:BizyAir_NanoBananaPro.aspect_ratio": "{{ratio}}",
      "587:BizyAir_NanoBananaPro.resolution": "{{size}}"
    }
  }
}
```

---

## 3. ModelScope (OpenAI-compatible)

```json
{
  "id": "modelscope",
  "name": "ModelScope",
  "baseUrl": "https://api-inference.modelscope.cn",
  "apiType": "openai",
  "apiKey": "YOUR_MODELSCOPE_KEY",
  "enabled": true
}
```

---

## 4. SiliconFlow (OpenAI-compatible)

```json
{
  "id": "siliconflow",
  "name": "SiliconFlow",
  "baseUrl": "https://api.siliconflow.cn",
  "apiType": "openai",
  "apiKey": "YOUR_SILICONFLOW_KEY",
  "enabled": true
}
```

---

## 5. Local ComfyUI Templates

### RequestTemplate (use meta.json mapping)
```json
{
  "enabled": true,
  "endpoint": "/w/v1/webapp/task/openapi/create",
  "method": "POST",
  "bodyType": "json",
  "headers": { "Content-Type": "application/json" },
  "body": {
    "web_app_id": "{{modelName}}",
    "input_values": {
      "seed": "{{seed:number}}",
      "steps": "{{steps:number}}",
      "sampler": "{{sampler}}",
      "scheduler": "{{scheduler}}",
      "width": "{{width:number}}",
      "height": "{{height:number}}",
      "batch": "{{batch:number}}"
    }
  }
}
```

### Direct node mapping (no meta.json)
```json
{
  "web_app_id": "{{modelName}}",
  "input_values": {
    "44:KSampler.seed": "{{seed:number}}",
    "44:KSampler.steps": "{{steps:number}}",
    "44:KSampler.sampler_name": "{{sampler}}",
    "44:KSampler.scheduler": "{{scheduler}}",
    "41:EmptySD3LatentImage.width": "{{width:number}}",
    "41:EmptySD3LatentImage.height": "{{height:number}}",
    "41:EmptySD3LatentImage.batch_size": "{{batch:number}}"
  }
}
```

---

## 6. AsyncConfig (Generic)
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

## 7. Provider Bundles (Optional Import)

```json
[
  { "id": "bizyair", "name": "BizyAir", "baseUrl": "https://api.bizyair.cn", "apiType": "modelscope", "apiKey": "", "enabled": true },
  { "id": "modelscope", "name": "ModelScope", "baseUrl": "https://api-inference.modelscope.cn", "apiType": "openai", "apiKey": "", "enabled": true },
  { "id": "siliconflow", "name": "SiliconFlow", "baseUrl": "https://api.siliconflow.cn", "apiType": "openai", "apiKey": "", "enabled": true },
  { "id": "local-comfyui", "name": "Local ComfyUI", "baseUrl": "http://127.0.0.1:9527", "apiType": "openai", "apiKey": "", "useProxy": true, "enabled": true }
]
```

