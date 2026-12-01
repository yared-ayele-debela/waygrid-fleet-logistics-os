import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface KanbanColumnConfig<C extends string = string> {
  id: C;
  title: string;
  accentColor: string;
  description?: string;
}

export interface KanbanBoardProps<T, C extends string = string> {
  columns: KanbanColumnConfig<C>[];
  items: T[];
  getItemId: (item: T) => string;
  getItemColumn: (item: T) => C;
  onMoveItem: (itemId: string, targetColumn: C) => void;
  renderCard: (item: T, helpers: { isDragging: boolean }) => ReactNode;
  emptyColumnMessage?: string;
  canDrag?: boolean;
  className?: string;
}

export function KanbanBoard<T, C extends string = string>({
  columns,
  items,
  getItemId,
  getItemColumn,
  onMoveItem,
  renderCard,
  emptyColumnMessage = 'No items in this column',
  canDrag = true,
  className,
}: KanbanBoardProps<T, C>) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<C | null>(null);

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4',
        className,
      )}
    >
      {columns.map((column) => {
        const columnItems = items.filter((item) => getItemColumn(item) === column.id);
        const isOver = dragOverColumn === column.id;

        return (
          <section
            key={column.id}
            aria-label={`${column.title} column, ${columnItems.length} items`}
            onDragOver={(e) => {
              if (!canDrag) return;
              e.preventDefault();
              setDragOverColumn(column.id);
            }}
            onDragLeave={() => {
              if (dragOverColumn === column.id) setDragOverColumn(null);
            }}
            onDrop={(e) => {
              if (!canDrag) return;
              e.preventDefault();
              setDragOverColumn(null);
              const itemId = e.dataTransfer.getData('text/plain') || draggingId;
              setDraggingId(null);
              if (itemId) {
                onMoveItem(itemId, column.id);
              }
            }}
            className={cn(
              'flex min-h-[420px] flex-col rounded-2xl border bg-subtle/60 p-3.5 transition-all',
              isOver
                ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20 dark:bg-brand-950/30'
                : 'border-border',
            )}
          >
            <header className="mb-3 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: column.accentColor }}
                />
                <h3 className="truncate text-sm font-semibold text-ink">{column.title}</h3>
              </div>
              <span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold text-muted border border-border">
                {columnItems.length}
              </span>
            </header>

            <div className="flex flex-1 flex-col gap-3">
              {columnItems.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                  {emptyColumnMessage}
                </div>
              ) : (
                columnItems.map((item) => {
                  const id = getItemId(item);
                  const isDragging = draggingId === id;
                  return (
                    <div
                      key={id}
                      draggable={canDrag}
                      onDragStart={(e) => {
                        if (!canDrag) return;
                        setDraggingId(id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverColumn(null);
                      }}
                      className={cn(
                        'transition-opacity',
                        canDrag && 'cursor-grab active:cursor-grabbing',
                        isDragging && 'opacity-50',
                      )}
                    >
                      {renderCard(item, { isDragging })}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
