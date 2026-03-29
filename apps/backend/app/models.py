from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


TaskStatus = Literal['queued', 'running', 'completed', 'failed', 'cancelled']


class CreateTaskPayload(BaseModel):
    type: Literal['image', 'video']
    modelId: str
    prompt: str = ''
    ratio: str | None = None
    resolution: str | None = None
    duration: int | None = None
    width: int | None = None
    height: int | None = None
    size: str | None = None
    sourceImages: list[str] = Field(default_factory=list)
    sourceImage: str | None = None
    sourceNodeId: str | None = None
    options: dict[str, Any] = Field(default_factory=dict)
    maskDataUrl: str | None = None
    customParams: dict[str, Any] = Field(default_factory=dict)


class TaskRecord(BaseModel):
    taskId: str
    remoteTaskId: str | None = None
    status: TaskStatus
    progress: int = 0
    url: str | None = None
    urls: list[str] = Field(default_factory=list)
    outputUrls: list[str] = Field(default_factory=list)
    width: int | None = None
    height: int | None = None
    error: str | None = None
    message: str | None = None
    createdAt: float
    payload: CreateTaskPayload


class ProviderTestResponse(BaseModel):
    status: str
    message: str | None = None


class ProviderConfigPayload(BaseModel):
    id: str
    name: str | None = None
    baseUrl: str | None = None
    apiType: str | None = None
    apiKey: str | None = None
    enabled: bool | None = True


class ProviderConfigResponse(BaseModel):
    success: bool = True
    providers: list[dict[str, Any]] = Field(default_factory=list)
    message: str | None = None


class ChatMessage(BaseModel):
    role: str
    content: Any


class ChatPayload(BaseModel):
    sessionId: str
    modelId: str
    messages: list[ChatMessage] = Field(default_factory=list)
    attachments: list[Any] = Field(default_factory=list)


class ChatResponse(BaseModel):
    message: dict[str, Any] | None = None
    content: str | None = None


class TextPayload(BaseModel):
    modelId: str | None = None
    messages: list[ChatMessage] = Field(default_factory=list)
    mode: str | None = None


class TextResponse(BaseModel):
    text: str | None = None
    content: str | None = None
    message: str | None = None
    result: str | None = None


class AnalysisPayload(BaseModel):
    mode: str | None = None
    modelId: str | None = None
    prompt: str | None = None
    messages: list[ChatMessage] = Field(default_factory=list)


class AnalysisResponse(BaseModel):
    content: str | None = None
    text: str | None = None
    message: str | None = None
    result: str | None = None


class AssetUploadPayload(BaseModel):
    dataUrl: str


class AssetUploadResponse(BaseModel):
    url: str | None = None
    urls: list[str] = Field(default_factory=list)
    outputUrls: list[str] = Field(default_factory=list)


class ProjectPayload(BaseModel):
    content: str | None = None
    mode: str | None = None
    projectName: str | None = None
    workflowName: str | None = None
    nodes: list[Any] = Field(default_factory=list)
    connections: list[Any] = Field(default_factory=list)
    history: list[Any] = Field(default_factory=list)
    chatSessions: list[Any] = Field(default_factory=list)
    characterLibrary: list[Any] = Field(default_factory=list)
    view: Any = None
    timestamp: str | None = None
    version: str | None = None
    type: str | None = None


class ProjectResponse(BaseModel):
    success: bool = True
    url: str | None = None
    fileName: str | None = None
    project: dict[str, Any] | None = None
    message: str | None = None
