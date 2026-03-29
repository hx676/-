from __future__ import annotations

import json
import os
from collections.abc import MutableMapping

from .models import TaskRecord

# ── 任务内存存储 ──
TASKS: MutableMapping[str, TaskRecord] = {}

# ── 供应商配置（内存 + 文件持久化）──
PROVIDERS: MutableMapping[str, dict] = {}

# 持久化文件路径（与 store.py 同级目录）
_PROVIDERS_FILE = os.path.join(os.path.dirname(__file__), '..', 'providers.json')


def load_providers() -> None:
    """启动时从 JSON 文件加载供应商配置到内存"""
    global PROVIDERS
    path = os.path.abspath(_PROVIDERS_FILE)
    if not os.path.exists(path):
        return
    try:
        with open(path, 'r', encoding='utf-8') as f:
            data = json.load(f)  # 读取 JSON 文件
        if isinstance(data, dict):
            PROVIDERS.update(data)  # 合并到内存字典
    except (json.JSONDecodeError, IOError) as e:
        print(f'[store] 加载 providers.json 失败: {e}')


def save_providers() -> None:
    """将内存中的供应商配置写入 JSON 文件持久化"""
    path = os.path.abspath(_PROVIDERS_FILE)
    try:
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(dict(PROVIDERS), f, ensure_ascii=False, indent=2)  # 写入 JSON
    except IOError as e:
        print(f'[store] 保存 providers.json 失败: {e}')


# 模块加载时自动读取持久化配置
load_providers()
