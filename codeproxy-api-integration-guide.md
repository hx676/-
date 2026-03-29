# CodeProxy API 接入文档

## 1. 文档目的

本文档面向第三方 AI 客户端、OpenAI 兼容客户端、脚本程序或中间层服务，说明如何直接接入 `CodeProxy` API。

这不是 `OpenCode` 配置文档，而是标准 API 接入文档。

本文档基于 `2026-03-29` 的真实接口测试结果整理。

## 2. 当前接口概览

### 2.1 基础地址

```text
https://codeproxy.dev/v1
```

### 2.2 鉴权方式

使用 Bearer Token：

```http
Authorization: Bearer YOUR_CODEPROXY_API_KEY
```

### 2.3 当前已验证的模型可见性规则

`CodeProxy` 的模型支持不是全局固定写死的，而是和 `API Key` 绑定。

也就是说：

- 不同的 `API Key`，`GET /v1/models` 返回结果可能不同
- 某把 key 能看到 `grok-4`，不代表另一把 key 也一定能看到
- 某把 key 能看到 GPT 系列，也不代表另一把 key 一定能调用

因此实际接入前，建议所有客户端都先执行一次：

```http
GET /v1/models
```

再根据返回结果动态选择模型。

## 3. 已验证的接口能力

本次已经实际验证通过的接口：

- `GET /v1/models`
- `POST /v1/responses`
- `POST /v1/chat/completions`

结论：

- 这条 `CodeProxy` 接口同时兼容 `OpenAI Responses API`
- 也兼容传统的 `OpenAI Chat Completions API`

对于大多数第三方 AI 客户端来说：

- 如果客户端支持 OpenAI 兼容接口，优先可直接使用 `/v1/chat/completions`
- 如果客户端或中间层支持新版 Responses API，也可以直接走 `/v1/responses`

## 4. 快速接入参数

如果某个客户端要求你填写 OpenAI 兼容参数，直接这样填：

### 4.1 OpenAI Compatible 配置

```text
Base URL: https://codeproxy.dev/v1
API Key: YOUR_CODEPROXY_API_KEY
Model: grok-4
```

### 4.2 推荐默认值

```text
Model: grok-4
Temperature: 0 或客户端默认值
Streaming: 可选，本文档未对流式做专项验证
```

## 5. 支持模型

### 5.1 重要说明

`CodeProxy` 的“支持模型”要分两层理解：

- `GET /v1/models` 返回的“该 key 可见模型”
- 这些模型在当前时刻是否“真的可正常生成”

这两者不完全等价。

有些 key 能列出模型，但生成时仍可能失败。

### 5.2 当前已实测到的完整模型清单

截至 `2026-03-29`，我们实测到两类 `CodeProxy API Key`：

#### A. Grok Key

`GET /v1/models` 返回：

- `grok-4`

对应原始返回：

```json
{
  "data": [
    {
      "id": "grok-4",
      "type": "model",
      "display_name": "grok-4",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "object": "list"
}
```

实测结果：

- `grok-4` 可正常生成

#### B. GPT Key

`GET /v1/models` 返回：

- `gpt-5.4`
- `gpt-5.3`
- `gpt-5.3-codex`
- `gpt-5.2`
- `gpt-5.2-codex`
- `gpt-5.1-codex-max`
- `gpt-5.1-codex`
- `gpt-5.1`
- `gpt-5.1-codex-mini`
- `gpt-5`

对应原始返回结构里，这些模型都有标准字段：

- `id`
- `display_name`
- `type`
- `owned_by`

实测结果：

- 这些模型在 `2026-03-29` 当天虽然可以被列出来
- 但真实生成请求全部失败
- 服务端错误为：

```json
{"error":{"message":"No available accounts: no available accounts","type":"api_error"}}
```

### 5.3 当前“已验证可正常生成”的模型

截至 `2026-03-29`，当前真正通过生成测试的模型只有：

- `grok-4`

### 5.4 当前“可见但未通过生成”的模型

截至 `2026-03-29`，以下模型虽然在某把 GPT Key 的 `/v1/models` 中可见，但未通过真实生成验证：

- `gpt-5.4`
- `gpt-5.3`
- `gpt-5.3-codex`
- `gpt-5.2`
- `gpt-5.2-codex`
- `gpt-5.1-codex-max`
- `gpt-5.1-codex`
- `gpt-5.1`
- `gpt-5.1-codex-mini`
- `gpt-5`

## 6. 接口说明

### 6.1 获取模型列表

#### 请求

```http
GET /v1/models
Authorization: Bearer YOUR_CODEPROXY_API_KEY
```

#### cURL 示例

```bash
curl https://codeproxy.dev/v1/models \
  -H "Authorization: Bearer YOUR_CODEPROXY_API_KEY"
```

#### 成功响应示例

```json
{
  "data": [
    {
      "id": "grok-4",
      "type": "model",
      "display_name": "grok-4",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "object": "list"
}
```

### 6.2 Responses API

#### 接口地址

```text
POST /v1/responses
```

#### 最小请求体

```json
{
  "model": "grok-4",
  "input": "Reply with RESPONSES_OK only."
}
```

#### cURL 示例

```bash
curl https://codeproxy.dev/v1/responses \
  -H "Authorization: Bearer YOUR_CODEPROXY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "grok-4",
    "input": "Reply with RESPONSES_OK only."
  }'
```

#### 成功响应示例

```json
{
  "id": "resp_xxx",
  "object": "response",
  "status": "completed",
  "model": "grok-4",
  "output": [
    {
      "type": "message",
      "role": "assistant",
      "content": [
        {
          "type": "output_text",
          "text": "RESPONSES_OK"
        }
      ]
    }
  ]
}
```

#### 关键字段

- `model`
  - 模型 ID，当前为 `grok-4`
- `input`
  - 输入内容，可直接传字符串
- `output[].content[].text`
  - 主回复文本

### 6.3 Chat Completions API

#### 接口地址

```text
POST /v1/chat/completions
```

#### 最小请求体

```json
{
  "model": "grok-4",
  "messages": [
    {
      "role": "user",
      "content": "Reply with CHAT_OK only."
    }
  ],
  "max_tokens": 16,
  "temperature": 0,
  "stream": false
}
```

#### cURL 示例

```bash
curl https://codeproxy.dev/v1/chat/completions \
  -H "Authorization: Bearer YOUR_CODEPROXY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "grok-4",
    "messages": [
      {
        "role": "user",
        "content": "Reply with CHAT_OK only."
      }
    ],
    "max_tokens": 16,
    "temperature": 0,
    "stream": false
  }'
```

#### 成功响应示例

```json
{
  "id": "chatcmpl_xxx",
  "object": "chat.completion",
  "model": "grok-4",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "CHAT_OK"
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 2,
    "total_tokens": 12
  }
}
```

#### 关键字段

- `messages`
  - 标准 OpenAI chat 格式
- `choices[0].message.content`
  - 主回复文本

## 7. 推荐接入方式

### 7.1 给第三方 OpenAI 兼容客户端

如果你的客户端支持 OpenAI 兼容接入，优先建议这样配置：

```text
Provider Type: OpenAI Compatible
Base URL: https://codeproxy.dev/v1
API Key: YOUR_CODEPROXY_API_KEY
Model: grok-4
```

### 7.2 给程序或中间层服务

推荐优先级：

1. 如果你的 SDK 或框架默认支持 `chat/completions`，直接用它
2. 如果你明确要走新版 OpenAI Responses API，再用 `/v1/responses`

## 8. Python 接入示例

### 8.1 Chat Completions

```python
from openai import OpenAI

client = OpenAI(
    api_key="YOUR_CODEPROXY_API_KEY",
    base_url="https://codeproxy.dev/v1",
)

resp = client.chat.completions.create(
    model="grok-4",
    messages=[
        {"role": "user", "content": "Reply with PYTHON_OK only."}
    ],
    max_tokens=16,
    temperature=0,
)

print(resp.choices[0].message.content)
```

### 8.2 Responses API

```python
from openai import OpenAI

client = OpenAI(
    api_key="YOUR_CODEPROXY_API_KEY",
    base_url="https://codeproxy.dev/v1",
)

resp = client.responses.create(
    model="grok-4",
    input="Reply with PYTHON_RESPONSES_OK only."
)

print(resp.output[0].content[0].text)
```

## 9. JavaScript / TypeScript 接入示例

### 9.1 Chat Completions

```ts
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.CODEPROXY_API_KEY,
  baseURL: "https://codeproxy.dev/v1",
});

const resp = await client.chat.completions.create({
  model: "grok-4",
  messages: [
    { role: "user", content: "Reply with JS_OK only." }
  ],
  max_tokens: 16,
  temperature: 0,
});

console.log(resp.choices[0].message.content);
```

### 9.2 Responses API

```ts
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.CODEPROXY_API_KEY,
  baseURL: "https://codeproxy.dev/v1",
});

const resp = await client.responses.create({
  model: "grok-4",
  input: "Reply with JS_RESPONSES_OK only.",
});

console.log(resp.output[0].content[0].text);
```

## 10. 错误处理建议

### 10.1 先查模型列表

接入前建议先执行：

```http
GET /v1/models
```

原因：

- 不同 API Key 可能看到不同模型
- 先确认 key 对应的实际可见模型，避免写死错误模型名

### 10.2 常见排查顺序

当请求失败时，建议按这个顺序排查：

1. `GET /v1/models` 是否成功
2. 模型名是否真的在返回列表中
3. `Authorization` 是否正确
4. `base_url` 是否精确写成 `https://codeproxy.dev/v1`
5. 先用最小请求体验证，再加复杂参数

## 11. 当前实测结论

截至 `2026-03-29`，当前已确认的情况如下：

### 11.1 Grok Key

- `CodeProxy` 可正常鉴权
- `GET /v1/models` 正常
- `POST /v1/responses` 正常
- `POST /v1/chat/completions` 正常
- 当前已验证可正常生成的模型：`grok-4`

### 11.2 GPT Key

- `GET /v1/models` 正常
- 模型列表可见，共 10 个 GPT 系列模型
- 但真实生成失败
- 当前错误为：`No available accounts: no available accounts`

### 11.3 最终判断

如果你要写给第三方 AI 或客户端的稳定接入文档，当前最可靠的写法应当是：

- 先调用 `/v1/models` 获取当前 key 的可见模型
- 当前已实际验证稳定可生成的模型：`grok-4`
- 对 GPT 系列模型，当前只能写成“某些 key 可见，但未保证当前可生成”

## 12. 最终推荐

如果你要让“别的 AI”或“别的客户端”接进来，最实用的配置就是：

```text
Base URL: https://codeproxy.dev/v1
API Key: YOUR_CODEPROXY_API_KEY
Model: grok-4
API Format: OpenAI Compatible
```

如果客户端支持新版 Responses API：

- 直接走 `/v1/responses`

如果客户端只支持传统 OpenAI chat：

- 直接走 `/v1/chat/completions`
