import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../Common/Modal';

type NodePickerItem = {
  type: string;
  label: string;
  category: string;
  keywords: string[];
};

type NodePickerModalProps = {
  open: boolean;
  theme: string;
  items: NodePickerItem[];
  onClose: () => void;
  onSelect: (item: NodePickerItem) => void;
};

const CATEGORY_LABELS: Record<string, string> = {
  core: '基础',
  generation: '生成',
  storyboard: '分镜',
  media: '媒体',
  grid: '九宫格',
  camera: '镜头',
  provider: '接口',
  other: '其他',
};

export const NodePickerModal = ({
  open,
  theme,
  items,
  onClose,
  onSelect,
}: NodePickerModalProps) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [item.label, item.type, item.category, ...item.keywords].join(' ').toLowerCase().includes(q),
    );
  }, [items, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, NodePickerItem[]>();
    filtered.forEach((item) => {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  if (!open) return null;

  return (
    <Modal isOpen={open} onClose={onClose} title="添加节点" theme={theme}>
      <div className="space-y-4">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索节点..."
          className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${theme === 'dark' ? 'bg-zinc-900 border-zinc-700 text-zinc-100' : 'bg-white border-zinc-300 text-zinc-900'}`}
        />

        <div className="max-h-[60vh] overflow-y-auto space-y-4">
          {grouped.length === 0 ? (
            <div className={`text-sm ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}>
              没有匹配的节点
            </div>
          ) : (
            grouped.map(([category, list]) => (
              <div key={category} className="space-y-2">
                <div
                  className={`text-xs font-semibold uppercase tracking-wider ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}
                >
                  {CATEGORY_LABELS[category] || category}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {list.map((item) => (
                    <button
                      key={item.type}
                      onClick={() => onSelect(item)}
                      className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${theme === 'dark' ? 'border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800' : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50'}`}
                    >
                      <div className="font-medium">{item.label}</div>
                      <div
                        className={`mt-1 text-xs ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}
                      >
                        {item.type}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
};
