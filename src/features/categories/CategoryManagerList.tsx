import { Link } from 'react-router';
import * as Menu from '@radix-ui/react-dropdown-menu';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { IconButton } from '@/components';
import { useBreakpoint } from '@/lib/breakpoints';
import { cn } from '@/lib/cn';
import { CategoryBadge } from './CategoryBadge';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useMoveCategory } from './useMoveCategory';
import type { Category } from './useCategories';

export function CategoryManagerList({
  workspaceId,
  categories,
}: {
  workspaceId: string;
  categories: readonly Category[];
}) {
  const { move, announcement } = useMoveCategory(workspaceId);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const indexOf = (id: string | number) => categories.findIndex((c) => c.id === id);
  const nameOf = (id: string | number) => categories[indexOf(id)]?.name ?? 'Category';
  const where = (id: string | number) => `position ${indexOf(id) + 1} of ${categories.length}`;

  // dnd-kit reads these aloud during keyboard and pointer drags.
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}, ${where(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${where(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} was dropped at ${where(over.id)}.` : undefined,
    onDragCancel: ({ active }) =>
      `Moving cancelled. ${nameOf(active.id)} stayed at ${where(active.id)}.`,
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id) move(categories, String(active.id), indexOf(over.id));
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'To reorder, press Space or Enter to pick up. Use the arrow keys to move, Space or Enter to drop, or Escape to cancel.',
          },
        }}
      >
        <SortableContext items={categories.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {categories.map((c, i) => (
              <SortableRow
                key={c.id}
                workspaceId={workspaceId}
                category={c}
                isFirst={i === 0}
                isLast={i === categories.length - 1}
                onMove={(toIndex) => move(categories, c.id, toIndex)}
                index={i}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {/* Announces button/menu moves (drag moves are announced by dnd-kit). */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

function SortableRow({
  workspaceId,
  category: c,
  index,
  isFirst,
  isLast,
  onMove,
}: {
  workspaceId: string;
  category: Category;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onMove: (toIndex: number) => void;
}) {
  const bp = useBreakpoint();
  const { openEdit, openDelete } = useCategoryDialogs();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: c.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'relative flex items-center gap-1 bg-surface pr-2 first:rounded-t-lg last:rounded-b-lg',
        isDragging && 'z-10 shadow-menu',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={`Reorder ${c.name}`}
        className={cn(
          'grid h-14 w-9 shrink-0 cursor-grab touch-manipulation place-items-center text-muted select-none',
          '[-webkit-touch-callout:none] hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
          isDragging && 'cursor-grabbing',
        )}
        {...attributes}
        {...listeners}
      >
        <GripVertical aria-hidden className="size-4" />
      </button>

      <Link
        to={`/w/${workspaceId}/c/${c.id}`}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-3 pr-2 outline-none hover:bg-hover focus-visible:bg-hover"
      >
        <CategoryBadge color={c.color} icon={c.icon} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{c.name}</span>
          {c.description ? (
            <span className="block truncate text-[13px] text-muted">{c.description}</span>
          ) : null}
        </span>
      </Link>

      {bp === 'mobile' ? (
        <RowMenu
          name={c.name}
          isFirst={isFirst}
          isLast={isLast}
          onEdit={() => openEdit(c.id)}
          onDelete={() => openDelete(c.id)}
          onMoveUp={() => onMove(index - 1)}
          onMoveDown={() => onMove(index + 1)}
        />
      ) : (
        <>
          <IconButton
            aria-label={`Move ${c.name} up`}
            disabled={isFirst}
            onClick={() => onMove(index - 1)}
          >
            <ChevronUp aria-hidden className="size-4" />
          </IconButton>
          <IconButton
            aria-label={`Move ${c.name} down`}
            disabled={isLast}
            onClick={() => onMove(index + 1)}
          >
            <ChevronDown aria-hidden className="size-4" />
          </IconButton>
          <IconButton aria-label={`Edit ${c.name}`} onClick={() => openEdit(c.id)}>
            <Pencil aria-hidden className="size-4" />
          </IconButton>
          <IconButton
            aria-label={`Delete ${c.name}`}
            onClick={() => openDelete(c.id)}
            className="hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 aria-hidden className="size-4" />
          </IconButton>
        </>
      )}
    </li>
  );
}

const menuItem =
  'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-sm outline-none select-none data-[disabled]:cursor-default data-[disabled]:text-muted data-[highlighted]:bg-hover';

/** Mobile: one "more" button instead of four, keeping rows readable at 360 px. */
function RowMenu({
  name,
  isFirst,
  isLast,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  name: string;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <IconButton aria-label={`Options for ${name}`}>
          <MoreHorizontal aria-hidden className="size-5" />
        </IconButton>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={4}
          className="z-50 w-52 rounded-lg border border-border bg-surface p-1.5 shadow-menu"
        >
          <Menu.Item className={menuItem} onSelect={onEdit}>
            <Pencil aria-hidden className="size-4 text-muted" /> Edit
          </Menu.Item>
          <Menu.Item className={menuItem} disabled={isFirst} onSelect={onMoveUp}>
            <ArrowUp aria-hidden className="size-4 text-muted" /> Move up
          </Menu.Item>
          <Menu.Item className={menuItem} disabled={isLast} onSelect={onMoveDown}>
            <ArrowDown aria-hidden className="size-4 text-muted" /> Move down
          </Menu.Item>
          <Menu.Separator className="my-1.5 h-px bg-border" />
          <Menu.Item className={cn(menuItem, 'text-danger')} onSelect={onDelete}>
            <Trash2 aria-hidden className="size-4" /> Delete
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
