import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import type { Comment } from '@duwoh/shared';
import {
  Avatar,
  Box,
  Button,
  IconButton,
  InputBase,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { initialsOf } from '../../../shared/utils/format';
import { timeAgo } from '../../../shared/utils/duration';
import { ImageGallery } from './ImageGallery';
import { LinkifiedText } from './LinkifiedText';

interface CommentItemProps {
  comment: Comment;
  now: Date;
  canEdit: boolean;
  canDelete: boolean;
  onSave: (body: string) => Promise<boolean>;
  onDelete: () => void;
}

export function CommentItem({
  comment,
  now,
  canEdit,
  canDelete,
  onSave,
  onDelete,
}: CommentItemProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const author = comment.author?.name ?? 'Usuario borrado';

  const save = async () => {
    if (editing === null || !editing.trim()) return;
    setSaving(true);
    if (await onSave(editing)) setEditing(null);
    setSaving(false);
  };

  return (
    <Box component="li" sx={{ display: 'flex', gap: 1.25, py: 1.25 }}>
      <Avatar
        sx={{
          width: 28,
          height: 28,
          fontSize: '0.6875rem',
          bgcolor: app.surfaceSoft,
          color: app.secondary,
        }}
      >
        {initialsOf(author)}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography sx={{ fontSize: '0.8125rem', fontWeight: 500, color: app.text }}>
            {author}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: app.muted }}>
            {timeAgo(comment.createdAt, now)}
            {comment.editedAt && ' · editado'}
          </Typography>
          {(canEdit || canDelete) && editing === null && (
            <IconButton
              aria-label="Opciones del comentario"
              size="small"
              onClick={(e) => setMenu(e.currentTarget)}
              sx={{ ml: 'auto', width: 26, height: 26, color: app.muted }}
            >
              <MoreHorizRoundedIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
        {editing === null ? (
          <Typography
            component="div"
            sx={{
              mt: 0.25,
              fontSize: '0.875rem',
              color: app.text,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
            }}
          >
            <LinkifiedText text={comment.body} />
          </Typography>
        ) : (
          <Box sx={{ mt: 0.5 }}>
            <InputBase
              value={editing}
              onChange={(e) => setEditing(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void save();
                if (e.key === 'Escape') setEditing(null);
              }}
              multiline
              autoFocus
              fullWidth
              inputProps={{ 'aria-label': 'Editar comentario', maxLength: 5000 }}
              sx={{
                fontSize: '0.875rem',
                p: 1,
                borderRadius: '8px',
                border: `1px solid ${app.outline}`,
              }}
            />
            <Box sx={{ display: 'flex', gap: 1, mt: 0.75, justifyContent: 'flex-end' }}>
              <Button size="small" onClick={() => setEditing(null)} disabled={saving}>
                Cancelar
              </Button>
              <Button
                size="small"
                variant="contained"
                onClick={() => void save()}
                disabled={saving || !editing.trim()}
              >
                Guardar
              </Button>
            </Box>
          </Box>
        )}
        {comment.attachments.length > 0 && (
          <Box sx={{ mt: 1 }}>
            <ImageGallery images={comment.attachments} size={72} />
          </Box>
        )}
      </Box>
      <Menu anchorEl={menu} open={menu !== null} onClose={() => setMenu(null)}>
        {canEdit && (
          <MenuItem
            onClick={() => {
              setMenu(null);
              setEditing(comment.body);
            }}
          >
            Editar
          </MenuItem>
        )}
        {canDelete && (
          <MenuItem
            onClick={() => {
              setMenu(null);
              onDelete();
            }}
            sx={{ color: 'error.main' }}
          >
            Borrar
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
}
