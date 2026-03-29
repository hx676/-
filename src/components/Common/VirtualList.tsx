import type { ReactNode, UIEvent } from 'react';
import type { CSSProperties } from 'react';
import { memo, useCallback, useRef, useState } from 'react';

type VirtualListProps<T extends { id?: string | number }> = {
  items: T[];
  itemHeight?: number;
  containerHeight?: number;
  renderItem: (item: T, index: number) => ReactNode;
  overscan?: number;
  className?: string;
};

type VirtualListItem<T> = { item: T; index: number; style: CSSProperties };

export const VirtualList = memo(
  <T extends { id?: string | number }>({
    items,
    itemHeight = 200,
    containerHeight = 500,
    renderItem,
    overscan = 2,
    className = '',
  }: VirtualListProps<T>) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [scrollTop, setScrollTop] = useState(0);

    const totalHeight = items.length * itemHeight;
    const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const endIndex = Math.min(
      items.length - 1,
      Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan,
    );

    const visibleItems: VirtualListItem<T>[] = [];
    for (let i = startIndex; i <= endIndex; i++) {
      visibleItems.push({
        item: items[i],
        index: i,
        style: {
          position: 'absolute',
          top: i * itemHeight,
          left: 0,
          right: 0,
          height: itemHeight,
        },
      });
    }

    const handleScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
      setScrollTop(e.currentTarget.scrollTop);
    }, []);

    return (
      <div
        ref={containerRef}
        className={className}
        style={{ overflow: 'auto', height: containerHeight }}
        onScroll={handleScroll}
      >
        <div style={{ height: totalHeight, position: 'relative' }}>
          {visibleItems.map(({ item, index, style }) => (
            <div key={item.id ?? index} style={style}>
              {renderItem(item, index)}
            </div>
          ))}
        </div>
      </div>
    );
  },
);
