from __future__ import annotations

import httpx  # 用于真实连接测试
from time import time
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .models import (
    AnalysisPayload,
    AnalysisResponse,
    AssetUploadPayload,
    AssetUploadResponse,
    ChatPayload,
    ChatResponse,
    CreateTaskPayload,
    ProjectPayload,
    ProjectResponse,
    ProviderTestResponse,
    ProviderConfigPayload,
    ProviderConfigResponse,
    TaskRecord,
    TextPayload,
    TextResponse,
)
from .store import PROVIDERS, TASKS, save_providers

app = FastAPI(title='PAI Canvas Backend')

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.get('/health')
def health() -> dict[str, str]:
    return {'status': 'ok'}


@app.post('/api/tasks/image', response_model=TaskRecord)
def create_image_task(payload: CreateTaskPayload) -> TaskRecord:
    task_id = f'task_{uuid4().hex}'
    task = TaskRecord(
        taskId=task_id,
        remoteTaskId=task_id,
        status='queued',
        progress=0,
        width=payload.width,
        height=payload.height,
        message='Image task accepted by backend stub',
        createdAt=time(),
        payload=payload,
    )
    TASKS[task_id] = task
    return task


@app.post('/api/tasks/video', response_model=TaskRecord)
def create_video_task(payload: CreateTaskPayload) -> TaskRecord:
    task_id = f'task_{uuid4().hex}'
    task = TaskRecord(
        taskId=task_id,
        remoteTaskId=task_id,
        status='queued',
        progress=0,
        width=payload.width,
        height=payload.height,
        message='Video task accepted by backend stub',
        createdAt=time(),
        payload=payload,
    )
    TASKS[task_id] = task
    return task


@app.get('/api/tasks/{task_id}', response_model=TaskRecord)
def get_task(task_id: str) -> TaskRecord:
    task = TASKS.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail='Task not found')

    elapsed = time() - task.createdAt
    if task.payload.type == 'image':
        if elapsed >= 4 and task.status not in ('completed', 'failed', 'cancelled'):
            task.status = 'completed'
            task.progress = 100
            task.url = PLACEHOLDER_IMAGE
            task.urls = [PLACEHOLDER_IMAGE]
            task.outputUrls = [PLACEHOLDER_IMAGE]
            task.message = 'Image task completed by backend stub'
        elif elapsed >= 2 and task.status == 'queued':
            task.status = 'running'
            task.progress = 55
            task.message = 'Image task running'
    else:
        if elapsed >= 5 and task.status not in ('completed', 'failed', 'cancelled'):
            task.status = 'completed'
            task.progress = 100
            task.url = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
            task.urls = [task.url]
            task.outputUrls = [task.url]
            task.message = 'Video task completed by backend stub'
        elif elapsed >= 2 and task.status == 'queued':
            task.status = 'running'
            task.progress = 50
            task.message = 'Video task running'

    return task


@app.post('/api/providers/test', response_model=ProviderTestResponse)
async def test_provider(payload: dict) -> ProviderTestResponse:
    """测试供应商连接 — 使用真实 HTTP 请求"""
    provider_id = str(payload.get('modelId') or payload.get('providerId') or '').strip()
    if not provider_id:
        return ProviderTestResponse(status='error', message='缺少供应商 ID')
    provider = PROVIDERS.get(provider_id)
    if not provider:
        return ProviderTestResponse(status='error', message=f'{provider_id} 未配置')
    if not provider.get('enabled', True):
        return ProviderTestResponse(status='error', message=f'{provider_id} 已禁用')

    base_url = (provider.get('baseUrl') or '').strip().rstrip('/')
    api_key = (provider.get('apiKey') or '').strip()

    # 如果没有 baseUrl，只检查是否有 apiKey
    if not base_url:
        if api_key:
            return ProviderTestResponse(status='success', message=f'{provider_id} API Key 已配置（无 Base URL）')
        return ProviderTestResponse(status='error', message=f'{provider_id} 缺少 Base URL 和 API Key')

    # 真实连接测试：发一个 GET 到 baseUrl
    try:
        headers = {}
        if api_key:
            headers['Authorization'] = f'Bearer {api_key}'  # 携带 API Key
        async with httpx.AsyncClient(timeout=10.0) as client:
            test_url = f'{base_url}/v1/models' if not base_url.endswith('/models') else base_url
            resp = await client.get(test_url, headers=headers)
            if resp.status_code < 500:
                return ProviderTestResponse(
                    status='success',
                    message=f'{provider_id} 连接成功 (HTTP {resp.status_code})',
                )
            return ProviderTestResponse(
                status='error',
                message=f'{provider_id} 服务端错误 (HTTP {resp.status_code})',
            )
    except httpx.ConnectError:
        return ProviderTestResponse(status='error', message=f'{provider_id} 无法连接到 {base_url}')
    except httpx.TimeoutException:
        return ProviderTestResponse(status='error', message=f'{provider_id} 连接超时')
    except Exception as e:
        return ProviderTestResponse(status='error', message=f'{provider_id} 测试失败: {str(e)[:100]}')


@app.get('/api/providers/config', response_model=ProviderConfigResponse)
def get_provider_config() -> ProviderConfigResponse:
    """获取所有供应商配置（隐藏 API Key 明文）"""
    sanitized = []
    for provider in PROVIDERS.values():
        sanitized.append({
            'id': provider.get('id'),
            'name': provider.get('name'),
            'baseUrl': provider.get('baseUrl'),
            'apiType': provider.get('apiType'),
            'enabled': provider.get('enabled', True),
            'hasApiKey': bool(provider.get('apiKey')),  # 只返回是否已配置，不返回明文
        })
    return ProviderConfigResponse(success=True, providers=sanitized)


@app.post('/api/providers/config', response_model=ProviderConfigResponse)
def save_provider_config(payload: ProviderConfigPayload) -> ProviderConfigResponse:
    """保存单个供应商配置并持久化到文件"""
    existing = PROVIDERS.get(payload.id, {})
    update_data = payload.model_dump(exclude_none=True)  # 只更新非 None 字段

    # 如果前端传了空字符串的 apiKey，表示清除；如果没传，保留原有
    if 'apiKey' in update_data and update_data['apiKey'] == '':
        update_data['apiKey'] = None
    elif 'apiKey' not in update_data or update_data.get('apiKey') is None:
        update_data['apiKey'] = existing.get('apiKey')  # 保留原有 Key

    PROVIDERS[payload.id] = {**existing, **update_data}
    save_providers()  # 持久化到 JSON 文件
    return get_provider_config()


@app.post('/api/providers/config/batch', response_model=ProviderConfigResponse)
def save_provider_config_batch(payload: list[ProviderConfigPayload]) -> ProviderConfigResponse:
    """批量保存供应商配置"""
    for item in payload:
        existing = PROVIDERS.get(item.id, {})
        update_data = item.model_dump(exclude_none=True)
        if 'apiKey' in update_data and update_data['apiKey'] == '':
            update_data['apiKey'] = None
        elif 'apiKey' not in update_data or update_data.get('apiKey') is None:
            update_data['apiKey'] = existing.get('apiKey')
        PROVIDERS[item.id] = {**existing, **update_data}
    save_providers()  # 一次性持久化
    return get_provider_config()


@app.delete('/api/providers/config/{provider_id}', response_model=ProviderConfigResponse)
def delete_provider_config(provider_id: str) -> ProviderConfigResponse:
    """删除供应商配置"""
    PROVIDERS.pop(provider_id, None)
    save_providers()
    return get_provider_config()


@app.get('/api/providers/status', response_model=ProviderConfigResponse)
def get_provider_status() -> ProviderConfigResponse:
    return get_provider_config()


@app.post('/api/chat/messages', response_model=ChatResponse)
def chat_messages(payload: ChatPayload) -> ChatResponse:
    last_content = ''
    if payload.messages:
        last_message = payload.messages[-1]
        if isinstance(last_message.content, str):
            last_content = last_message.content
        else:
            last_content = str(last_message.content)
    return ChatResponse(
        message={
            'id': f'msg_{uuid4().hex}',
            'role': 'assistant',
            'content': f'[stub] backend chat received: {last_content[:120]}',
            'timestamp': 0,
            'modelId': payload.modelId,
        },
        content=f'[stub] backend chat received: {last_content[:120]}',
    )


@app.post('/api/text/complete', response_model=TextResponse)
def text_complete(payload: TextPayload) -> TextResponse:
    text = ''
    if payload.messages:
        last_message = payload.messages[-1]
        text = last_message.content if isinstance(last_message.content, str) else str(last_message.content)
    return TextResponse(text=f'[stub] backend text received: {text[:120]}')


@app.post('/api/analysis/prompt-filter', response_model=AnalysisResponse)
def analysis_prompt_filter(payload: AnalysisPayload) -> AnalysisResponse:
    return AnalysisResponse(content=payload.prompt or '')


@app.post('/api/analysis/media', response_model=AnalysisResponse)
def analysis_media(payload: AnalysisPayload) -> AnalysisResponse:
    return AnalysisResponse(content='[stub] media analysis response')


@app.post('/api/assets/upload', response_model=AssetUploadResponse)
def assets_upload(payload: AssetUploadPayload) -> AssetUploadResponse:
    return AssetUploadResponse(url=payload.dataUrl, urls=[payload.dataUrl], outputUrls=[payload.dataUrl])


@app.post('/api/projects/export', response_model=ProjectResponse)
def projects_export(payload: ProjectPayload) -> ProjectResponse:
    return ProjectResponse(
        success=True,
        project=payload.model_dump(),
        fileName=f"{payload.projectName or payload.workflowName or 'project'}.json",
        message='backend export stub ready',
    )


@app.post('/api/projects/import', response_model=ProjectResponse)
def projects_import(payload: ProjectPayload) -> ProjectResponse:
    import json

    if not payload.content:
        return ProjectResponse(success=False, message='missing content', project={})
    try:
        parsed = json.loads(payload.content)
    except Exception as exc:
        return ProjectResponse(success=False, message=str(exc), project={})
    return ProjectResponse(success=True, project=parsed, message='backend import stub ready')
PLACEHOLDER_IMAGE = 'https://placehold.co/1024x1024/png?text=PAI+Canvas+Stub'
