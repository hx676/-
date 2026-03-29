import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Camera, FileText } from 'lucide-react';
import type { GraphNode } from '../../domains/types/graphTypes';

// 模块级别的变量，用于在拖拽过程中追踪被拖拽标签的原始文本
let draggingTagRawString: string | null = null;

// 设置全局方法供内联 ondragstart 调用
(window as any).__richEditorDragStart = (rawTag: string) => {
    draggingTagRawString = rawTag;
};
(window as any).__richEditorDragEnd = () => {
    draggingTagRawString = null;
};

export interface RichPromptEditorProps {
    value: string;
    onChange: (value: string) => void;
    // 渲染时根据 id 获取最新的节点数据
    getNodeById: (nodeId: string) => GraphNode | null;
    nodesData?: any;
    placeholder?: string;
    className?: string;
    theme?: string;
}

export interface RichPromptEditorRef {
    insertTag: (tagString: string) => void;
}

// 提取光标位置和恢复光标位置的辅助函数
const saveCaretPosition = (context: HTMLElement) => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    const preSelectionRange = range.cloneRange();
    preSelectionRange.selectNodeContents(context);
    preSelectionRange.setEnd(range.startContainer, range.startOffset);
    const start = preSelectionRange.toString().length;

    return {
        start,
        end: start + range.toString().length
    };
};

const restoreCaretPosition = (context: HTMLElement, savedPosition: { start: number, end: number } | null) => {
    if (!savedPosition) return;
    let charIndex = 0;
    const range = document.createRange();
    range.setStart(context, 0);
    range.collapse(true);
    let nodeStack: Node[] = [context];
    let node: Node | undefined;
    let foundStart = false;
    let stop = false;

    while (!stop && (node = nodeStack.pop())) {
        if (node.nodeType === Node.TEXT_NODE) {
            const nextCharIndex = charIndex + (node.nodeValue?.length || 0);
            if (!foundStart && savedPosition.start >= charIndex && savedPosition.start <= nextCharIndex) {
                range.setStart(node, savedPosition.start - charIndex);
                foundStart = true;
            }
            if (foundStart && savedPosition.end >= charIndex && savedPosition.end <= nextCharIndex) {
                range.setEnd(node, savedPosition.end - charIndex);
                stop = true;
            }
            charIndex = nextCharIndex;
        } else {
            let i = node.childNodes.length;
            while (i--) {
                nodeStack.push(node.childNodes[i]);
            }
        }
    }

    const sel = window.getSelection();
    if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
    }
};

// 匹配 {{node:id}} 或 {{node:id:property}} 或 {{camera-movement:data}} 的正则
const NODE_REGEX = /\{\{node:([^}:]+)(?::([^}]+))?\}\}|\{\{camera-movement:([^}]+)\}\}/g;

export const RichPromptEditor = React.forwardRef<RichPromptEditorRef, RichPromptEditorProps>(({
    value,
    onChange,
    getNodeById,
    nodesData,
    placeholder = '输入提示词...',
    className = '',
    theme = 'light'
}, ref) => {
    const editorRef = useRef<HTMLDivElement>(null);
    const savedRangeRef = useRef<Range | null>(null);

    // 暴露方法给外部，如运镜面板插入功能
    React.useImperativeHandle(ref, () => ({
        insertTag: (tagString: string) => {
            if (editorRef.current) {
                // 如果有暂存的光标范围，则恢复它
                if (savedRangeRef.current) {
                    const sel = window.getSelection();
                    sel?.removeAllRanges();
                    sel?.addRange(savedRangeRef.current);
                } else {
                    // 没有则将光标置于末尾
                    editorRef.current.focus();
                    const range = document.createRange();
                    range.selectNodeContents(editorRef.current);
                    range.collapse(false);
                    const sel = window.getSelection();
                    sel?.removeAllRanges();
                    sel?.addRange(range);
                }

                // 拼接新提示词并触发更新
                const currentRaw = parseContent(editorRef.current);
                // 使用原生的 execCommand 插入占位符
                document.execCommand('insertText', false, ` ${tagString} `);

                // 触发onChange让React知晓
                const newRawValue = parseContent(editorRef.current);
                if (newRawValue !== currentRaw) {
                    onChange(newRawValue);
                }
            }
        }
    }));

    // 保存真实的浏览器 Selection Range
    const saveSelectionRange = useCallback(() => {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && editorRef.current) {
            const range = sel.getRangeAt(0);
            if (editorRef.current.contains(range.commonAncestorContainer)) {
                savedRangeRef.current = range.cloneRange();
            }
        }
    }, []);

    // 将 raw string 转换为带有 HTML 标签的结构
    const renderContent = useCallback((text: string) => {
        if (!text) return '';

        // 替换所有的 {{node:...}} 或 {{camera-movement:data}} 为不可编辑的 tag HTML 字符串
        return text.replace(NODE_REGEX, (match, nodeId, property, cameraMovementData) => {
            if (match.startsWith('{{camera-movement')) {
                // 如果命中 camera-movement
                const validData = cameraMovementData || match.slice(18, -2);
                const parts = validData.split('|');
                const label = parts[0] || '镜头运镜';
                const baseClasses = "inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium shadow-sm align-middle cursor-grab active:cursor-grabbing border whitespace-nowrap";
                const colorClasses = theme === 'dark' ? 'bg-orange-500/20 text-orange-400 border-orange-500/50' : 'bg-orange-50 stroke-orange-200 border-orange-500 text-orange-600';
                const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`;

                return `&#8203;<span class="${baseClasses} ${colorClasses}" contenteditable="false" data-camera-movement="${validData.replace(/"/g, '&quot;')}" draggable="true" ondragstart="event.dataTransfer.setData('text/html', this.outerHTML); event.dataTransfer.effectAllowed='move'; window.__richEditorDragStart('{{camera-movement:${validData.replace(/'/g, "\\'").replace(/"/g, '&quot;')}}}'); this.classList.add('dragging-tag'); this.style.opacity='0.5';" ondragend="this.classList.remove('dragging-tag'); this.style.opacity='1'; window.__richEditorDragEnd();">
                    ${iconSvg} <span>${label}</span>
                </span>&#8203;`;
            }

            const node = getNodeById(nodeId);
            if (!node) {
                // 节点未找到（可能已断开或删除），仍然渲染一个灰色胶囊保留标签
                const fallbackLabel = property || '已断开';
                const baseClasses = "inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium shadow-sm align-middle cursor-grab active:cursor-grabbing border whitespace-nowrap";
                const colorClasses = theme === 'dark' ? 'bg-gray-800/40 text-gray-400 border-gray-600/50 border-dashed' : 'bg-gray-50 text-gray-400 border-gray-300 border-dashed';
                const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`;
                const rawTag = property ? `{{node:${nodeId}:${property}}}` : `{{node:${nodeId}}}`;
                return `&#8203;<span class="${baseClasses} ${colorClasses}" contenteditable="false" data-node-id="${nodeId}" ${property ? `data-node-property="${property}"` : ''} draggable="true" ondragstart="event.dataTransfer.setData('text/html', this.outerHTML); event.dataTransfer.effectAllowed='move'; window.__richEditorDragStart('${rawTag}'); this.classList.add('dragging-tag'); this.style.opacity='0.5';" ondragend="this.classList.remove('dragging-tag'); this.style.opacity='1'; window.__richEditorDragEnd();">
                    ${iconSvg} <span>${fallbackLabel}</span>
                </span>&#8203;`;
            }

            // 决定图标
            let iconSvg = '';
            if (node.type === 'camera-node') {
                // 压缩后的 Camera SVG
                iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`;
            } else {
                iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>`;
            }

            let label =
                (node.settings as any)?.label ||
                (node.type === 'camera-node'
                    ? '摄影机控制'
                    : node.type === 'script-beat'
                        ? '剧本节拍'
                        : '文本片段');
            let isPlaceholder = false;

            // 如果指定了属性，尝试读取该属性的值（例如摄影机面板选择了 `125mm`，则 property 为 `focalLength`）
            if (property) {
                if (node.type === 'camera-node') {
                    const propLabels: Record<string, string> = {
                        camera: '摄影机',
                        lens: '镜头',
                        focalLength: '焦距',
                        aperture: '光圈'
                    };
                    label = propLabels[property] || '摄影机控制';
                }

                if (node.settings) {
                    const propVal = (node.settings as any)[property];
                    if (propVal && typeof propVal === 'string' && propVal !== '不指定') {
                        label = propVal;
                    } else {
                        isPlaceholder = true;
                    }
                } else {
                    isPlaceholder = true;
                }
            }

            // 使用 draggable="true" 触发原生拖拽
            // 注意：不要加 select-none，这会破坏拖放触发
            // 如果是 placeholder (还未选择具体值)，以虚线和灰色显示
            const baseClasses = "inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium shadow-sm align-middle cursor-grab active:cursor-grabbing border whitespace-nowrap";
            let colorClasses = "";

            if (isPlaceholder) {
                colorClasses = theme === 'dark' ? 'bg-gray-800/40 text-gray-400 border-gray-600/50 border-dashed' : 'bg-gray-50 text-gray-400 border-gray-300 border-dashed';
            } else {
                colorClasses = theme === 'dark' ? 'bg-blue-900/40 text-blue-300 border-blue-700/50' : 'bg-blue-50 text-blue-600 border-blue-200';
            }

            const rawTag = property ? `{{node:${nodeId}:${property}}}` : `{{node:${nodeId}}}`;
            const tagHtml = `&#8203;<span class="${baseClasses} ${colorClasses}" contenteditable="false" data-node-id="${nodeId}" ${property ? `data-node-property="${property}"` : ''} draggable="true" ondragstart="event.dataTransfer.setData('text/html', this.outerHTML); event.dataTransfer.effectAllowed='move'; window.__richEditorDragStart('${rawTag}'); this.classList.add('dragging-tag'); this.style.opacity='0.5';" ondragend="this.classList.remove('dragging-tag'); this.style.opacity='1'; window.__richEditorDragEnd();">
                ${iconSvg} <span>${label}</span>
            </span>&#8203;`;

            return tagHtml;
        });
    }, [getNodeById, theme]);

    // 从 DOM 中解析出 raw string
    const parseContent = useCallback((element: HTMLElement) => {
        let result = '';
        element.childNodes.forEach(child => {
            if (child.nodeType === Node.TEXT_NODE) {
                // 剔除零宽字符，防止污染最终生成的 prompt 纯文本
                const cleanText = (child.textContent || '').replace(/\u200B/g, '');
                result += cleanText;
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                const el = child as HTMLElement;
                if (el.hasAttribute('data-node-id')) {
                    const nodeId = el.getAttribute('data-node-id');
                    const nodeProp = el.getAttribute('data-node-property');
                    if (nodeProp) {
                        result += `{{node:${nodeId}:${nodeProp}}}`;
                    } else {
                        result += `{{node:${nodeId}}}`;
                    }
                } else if (el.hasAttribute('data-camera-movement')) {
                    const data = el.getAttribute('data-camera-movement');
                    result += `{{camera-movement:${data}}}`;
                } else if (el.tagName === 'BR') {
                    result += '\n';
                } else if (el.tagName === 'DIV' || el.tagName === 'P') {
                    // 处理换行
                    const text = parseContent(el);
                    // 只有当内部有东西或者是空行时才加换行
                    result += (result ? '\n' : '') + text;
                } else {
                    result += parseContent(el);
                }
            }
        });

        // 简单处理末尾可能多出的换行
        return result.replace(/\n$/, '');
    }, []);

    // 监听外部 value 或者 nodes 变化更新 DOM
    // 当所连节点的属性发生变化（如更改变焦），重新触发 renderContent 以体现新数值
    useEffect(() => {
        if (editorRef.current) {
            const currentRaw = parseContent(editorRef.current);
            // 只要外部传入的 value 发生变化，或者需要强制刷新展示的 labels（此处通过 getNodeById 隐含依赖了 nodes 状态变化，需要在父组件里传入随节点变动而更新的 getNodeById 引用的属性，不过我们也可以直接无脑同步最新 HTML 结构）
            const newHtml = renderContent(value);
            if (currentRaw !== value || editorRef.current.innerHTML !== newHtml) {
                // 保存光标状态，防止 React 重新渲染 innerHTML 导致光标跳到最前面
                const savedCaret = saveCaretPosition(editorRef.current);
                editorRef.current.innerHTML = newHtml;

                if (document.activeElement === editorRef.current) {
                    restoreCaretPosition(editorRef.current, savedCaret);
                }
            }
        }
    }, [value, renderContent, parseContent, nodesData]);

    // 处理用户输入
    const handleInput = useCallback(() => {
        if (!editorRef.current) return;
        const newRawValue = parseContent(editorRef.current);
        if (newRawValue !== value) {
            onChange(newRawValue);
        }
    }, [onChange, value, parseContent]);

    const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        const tagHtml = e.dataTransfer.getData('text/html');
        // 识别出是我们自定义拖拽的胶囊标签
        const isOurTag = tagHtml && (tagHtml.includes('data-node-id') || tagHtml.includes('data-camera-movement'));
        if (isOurTag && editorRef.current) {
            e.preventDefault();
            e.stopPropagation();

            // 1. 获取光标落点
            let range = null;
            if (document.caretRangeFromPoint) {
                range = document.caretRangeFromPoint(e.clientX, e.clientY);
            } else if ((document as any).caretPositionFromPoint) {
                const pos = (document as any).caretPositionFromPoint(e.clientX, e.clientY);
                if (pos) {
                    range = document.createRange();
                    range.setStart(pos.offsetNode, pos.offset);
                    range.collapse(true);
                }
            }

            if (range) {
                // 方案：通过 value 层面删除原标签，再在光标位置插入标签
                // 这样不依赖 DOM 查找（DOM 会被 React re-render 覆盖）
                const draggedRawTag = draggingTagRawString;

                if (draggedRawTag) {
                    // 先从 value 中删除被拖拽的标签（仅删除第一个匹配）
                    const currentVal = value;
                    const idx = currentVal.indexOf(draggedRawTag);
                    let newVal = currentVal;
                    if (idx !== -1) {
                        newVal = currentVal.substring(0, idx) + currentVal.substring(idx + draggedRawTag.length);
                        // 清理多余空格
                        newVal = newVal.replace(/  +/g, ' ').trim();
                    }

                    // 通过光标位置计算在 raw text 中的插入偏移
                    // 首先更新 DOM 为删除后的 value
                    const newHtml = renderContent(newVal);
                    editorRef.current.innerHTML = newHtml;

                    // 重新计算光标落点（因为 DOM 已更新）
                    let insertRange = null;
                    if (document.caretRangeFromPoint) {
                        insertRange = document.caretRangeFromPoint(e.clientX, e.clientY);
                    } else if ((document as any).caretPositionFromPoint) {
                        const pos = (document as any).caretPositionFromPoint(e.clientX, e.clientY);
                        if (pos) {
                            insertRange = document.createRange();
                            insertRange.setStart(pos.offsetNode, pos.offset);
                            insertRange.collapse(true);
                        }
                    }

                    if (insertRange) {
                        const sel = window.getSelection();
                        sel?.removeAllRanges();
                        sel?.addRange(insertRange);
                    }

                    // 使用 execCommand 在光标处插入标签
                    document.execCommand('insertText', false, ` ${draggedRawTag} `);

                    // 清空拖拽追踪
                    draggingTagRawString = null;

                    // 解析最终结果并触发 onChange
                    const finalRawValue = parseContent(editorRef.current);
                    onChange(finalRawValue);
                    saveSelectionRange();
                } else {
                    // Fallback: 外部拖入的标签（不是内部移动）
                    const sel = window.getSelection();
                    sel?.removeAllRanges();
                    sel?.addRange(range);

                    let cleanHtml = tagHtml.replace(/opacity:\s*0\.5;?/, 'opacity: 1;');
                    cleanHtml = cleanHtml.replace('dragging-tag', '');
                    document.execCommand('insertHTML', false, cleanHtml);

                    saveSelectionRange();
                    handleInput();
                }
            }
            return;
        }

        setTimeout(() => {
            saveSelectionRange();
            handleInput();
        }, 0);
    }, [handleInput, value, renderContent, parseContent, onChange, saveSelectionRange]);

    // 处理拖拽经过，不仅要阻止默认行为（允许放置），还要让光标跟随鼠标移动，提供视觉反馈
    const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();

        // 尝试解析是否是我们的胶囊
        let isTagDrag = false;
        try {
            isTagDrag = e.dataTransfer.types.includes('text/html') || e.dataTransfer.types.includes('application/rich-prompt-tag');
        } catch (err) { }

        if (isTagDrag) {
            let range = null;
            if (document.caretRangeFromPoint) {
                range = document.caretRangeFromPoint(e.clientX, e.clientY);
            } else if ((document as any).caretPositionFromPoint) {
                const pos = (document as any).caretPositionFromPoint(e.clientX, e.clientY);
                if (pos) {
                    range = document.createRange();
                    range.setStart(pos.offsetNode, pos.offset);
                    range.collapse(true);
                }
            }

            if (range) {
                const sel = window.getSelection();
                sel?.removeAllRanges();
                sel?.addRange(range);
            }
        }
    }, []);

    // 处理粘贴，确保粘贴的是纯文本，防止粘贴富文本产生奇怪的 DOM 结构
    const handlePaste = useCallback((e: React.ClipboardEvent) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        document.execCommand('insertText', false, text);
    }, []);

    return (
        <div className="relative flex-1 w-full h-full min-h-0 flex flex-col">
            {!value && (
                <div className="absolute top-0 left-0 text-xs pointer-events-none opacity-50 px-1 py-1">
                    {placeholder}
                </div>
            )}
            <div
                ref={editorRef}
                className={`flex-1 h-full w-full outline-none text-xs leading-loose custom-scrollbar overflow-y-auto break-words whitespace-pre-wrap p-1 nodrag nopan ${className}`}
                contentEditable
                suppressContentEditableWarning
                onInput={handleInput}
                onBlur={(e) => {
                    handleInput();
                    saveSelectionRange();
                }}
                onMouseUp={saveSelectionRange}
                onKeyUp={saveSelectionRange}
                onPaste={handlePaste}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onMouseDown={e => e.stopPropagation()}
            />
        </div>
    );
});
