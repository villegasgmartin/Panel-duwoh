import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import type { Attachment } from '@duwoh/shared';
import { Box, ButtonBase, Dialog, IconButton, Link, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';

interface ImageGalleryProps {
  images: Attachment[];
  /** Si la imagen se puede borrar (quien la subió o un admin). */
  canDelete?: (image: Attachment) => boolean;
  onDelete?: (image: Attachment) => void;
  size?: number;
}

/** Miniaturas; un click abre la imagen grande con link al original. */
export function ImageGallery({ images, canDelete, onDelete, size = 88 }: ImageGalleryProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const [open, setOpen] = useState<Attachment | null>(null);
  if (images.length === 0) return null;

  return (
    <>
      <Box
        component="ul"
        sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 1 }}
      >
        {images.map((image) => (
          <Box
            component="li"
            key={image.id}
            sx={{ position: 'relative', '&:hover .delete': { opacity: 1 } }}
          >
            <ButtonBase
              onClick={() => setOpen(image)}
              aria-label="Ver imagen"
              sx={{
                width: size,
                height: size,
                borderRadius: '8px',
                overflow: 'hidden',
                border: `1px solid ${app.borderSoft}`,
                bgcolor: app.surfaceSoft,
              }}
            >
              <Box
                component="img"
                src={image.thumbnailUrl}
                alt=""
                loading="lazy"
                sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </ButtonBase>
            {onDelete && canDelete?.(image) && (
              <IconButton
                className="delete"
                aria-label="Borrar imagen"
                onClick={() => onDelete(image)}
                size="small"
                sx={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  width: 26,
                  height: 26,
                  opacity: { xs: 1, md: 0 },
                  color: '#fff',
                  bgcolor: 'rgba(0,0,0,0.55)',
                  transition: 'opacity 140ms ease-out',
                  '&:hover, &:focus-visible': { bgcolor: 'rgba(0,0,0,0.75)', opacity: 1 },
                  '& svg': { fontSize: 16 },
                }}
              >
                <DeleteRoundedIcon />
              </IconButton>
            )}
          </Box>
        ))}
      </Box>
      <Dialog
        open={open !== null}
        onClose={() => setOpen(null)}
        maxWidth={false}
        slotProps={{ paper: { sx: { bgcolor: 'transparent', boxShadow: 'none', m: 1 } } }}
      >
        {open && (
          <Box sx={{ position: 'relative' }}>
            <Box
              component="img"
              src={open.url}
              alt=""
              sx={{ display: 'block', maxWidth: '92vw', maxHeight: '84vh', borderRadius: '10px' }}
            />
            <Box
              sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}
            >
              <Typography sx={{ fontSize: '0.8125rem', color: '#fff' }}>
                {open.uploadedBy?.name ?? ''} · {open.width}×{open.height}
              </Typography>
              <Link
                href={open.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                  fontSize: '0.8125rem',
                  color: '#fff',
                }}
              >
                Abrir original <OpenInNewRoundedIcon sx={{ fontSize: 16 }} />
              </Link>
            </Box>
            <IconButton
              aria-label="Cerrar"
              onClick={() => setOpen(null)}
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                color: '#fff',
                bgcolor: 'rgba(0,0,0,0.55)',
              }}
            >
              <CloseRoundedIcon />
            </IconButton>
          </Box>
        )}
      </Dialog>
    </>
  );
}
