# GRSAI MVP

This folder is a minimal integration harness for the `https://grsai.dakka.com.cn` image API.

## What it does

- Sends the create request to `/`
- Sends the create request to `/v1/draw/nano-banana`
- Extracts the returned request id
- Polls `/v1/draw/result`
- Prints the final image URLs

## Required environment variables

- `GRSAI_API_KEY`

Optional:

- `GRSAI_BASE_URL` default: `https://grsai.dakka.com.cn`
- `GRSAI_MODEL` default: `nano-banana-fast`
- `GRSAI_PROMPT`
- `GRSAI_RATIO` default: `1:1`
- `GRSAI_SIZE` default: `1K`
- `GRSAI_URLS` comma-separated input image URLs
- `GRSAI_WEBHOOK`
- `GRSAI_SHUT_PROGRESS` default: `false`
- `GRSAI_POLL_INTERVAL_MS` default: `1500`
- `GRSAI_MAX_ATTEMPTS` default: `200`

## Run

PowerShell example:

```powershell
$env:GRSAI_API_KEY="your-key"
$env:GRSAI_PROMPT="一只可爱的猫咪在草地上玩耍"
node .\mvp\grsai\run.mjs
```

With input images:

```powershell
$env:GRSAI_API_KEY="your-key"
$env:GRSAI_PROMPT="提示词"
$env:GRSAI_URLS="https://example.com/example.png"
node .\mvp\grsai\run.mjs
```

## Success criteria

The script prints:

- create response
- request id
- poll status updates
- final result URLs

Notes:

- For polling mode, `webHook` must be `-1`
- The create endpoint is `/v1/draw/nano-banana`

Once this script is confirmed, the same payload can be written back into the app config.
