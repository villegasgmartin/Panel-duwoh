import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded';
import { CHECKLIST_MAX_ITEMS, type ChecklistItem } from '@duwoh/shared';
import { Box, Button, Checkbox, IconButton, InputBase, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

const newId = () => crypto.randomUUID().slice(0, 12);

function Row({
  item,
  disabled,
  onChange,
  onRemove,
}: {
  item: ChecklistItem;
  disabled: boolean;
  onChange: (item: ChecklistItem) => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const { app } = theme.palette;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({
      id: item.id,
    });
  return (
    <Box
      component="li"
      ref={setNodeRef}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        transform: CSS.Translate.toString(transform),
        transition,
      }}
    >
      <IconButton
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Reordenar "${item.text || 'ítem'}"`}
        size="small"
        disabled={disabled}
        sx={{ cursor: 'grab', color: app.muted, borderRadius: '6px', '& svg': { fontSize: 16 } }}
      >
        <DragIndicatorRoundedIcon />
      </IconButton>
      <Checkbox
        size="small"
        checked={item.done}
        disabled={disabled}
        onChange={(e) => onChange({ ...item, done: e.target.checked })}
        slotProps={{ input: { 'aria-label': `Hecho: ${item.text || 'ítem'}` } }}
        sx={{ p: 0.5 }}
      />
      <InputBase
        value={item.text}
        disabled={disabled}
        placeholder="Ítem"
        onChange={(e) => onChange({ ...item, text: e.target.value })}
        inputProps={{ 'aria-label': 'Texto del ítem', maxLength: 500 }}
        sx={{
          flex: 1,
          fontSize: '0.875rem',
          color: item.done ? app.muted : app.text,
          textDecoration: item.done ? 'line-through' : 'none',
        }}
      />
      <IconButton
        aria-label={`Borrar "${item.text || 'ítem'}"`}
        size="small"
        disabled={disabled}
        onClick={onRemove}
        sx={{ color: app.muted, borderRadius: '6px', '& svg': { fontSize: 16 } }}
      >
        <CloseRoundedIcon />
      </IconButton>
    </Box>
  );
}

/** Checklist editable: agregar, editar, tildar, borrar y reordenar arrastrando. */
export function ChecklistEditor({
  items,
  onChange,
  disabled = false,
}: {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const done = items.filter((item) => item.done).length;

  const handleEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((item) => item.id === active.id);
    const to = items.findIndex((item) => item.id === over.id);
    onChange(arrayMove(items, from, to));
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 0.5 }}>
        <Typography sx={{ fontSize: '0.8125rem', color: theme.palette.app.secondary }}>
          Checklist
        </Typography>
        {items.length > 0 && (
          <Typography sx={{ fontSize: '0.75rem', color: theme.palette.app.muted }}>
            {done}/{items.length}
          </Typography>
        )}
      </Box>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleEnd}>
        <SortableContext
          items={items.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                disabled={disabled}
                onChange={(next) =>
                  onChange(items.map((other) => (other.id === item.id ? next : other)))
                }
                onRemove={() => onChange(items.filter((other) => other.id !== item.id))}
              />
            ))}
          </Box>
        </SortableContext>
      </DndContext>
      <Button
        size="small"
        startIcon={<AddRoundedIcon />}
        disabled={disabled || items.length >= CHECKLIST_MAX_ITEMS}
        onClick={() => onChange([...items, { id: newId(), text: '', done: false }])}
        sx={{ mt: 0.5, color: theme.palette.app.secondary }}
      >
        Agregar ítem
      </Button>
    </Box>
  );
}
