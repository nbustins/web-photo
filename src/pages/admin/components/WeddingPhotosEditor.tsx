import { FC, useState } from 'react';
import { Button, Input, Space } from 'antd';
import { imageUrl } from '@utils/pathUtils';
import { Icons, IconButton } from '@ui/icons';
import {
  MAX_WEDDING_PHOTO_URL_LENGTH,
  MAX_WEDDING_PHOTOS,
  isAbsoluteHttpUrl,
} from './weddingPhotoFields';
import styles from './WeddingPhotosEditor.module.css';

/**
 * Ordered photo list of a wedding: add / remove / move up-down plus HTML5 drag & drop.
 * The array index IS the display order, so this control never sorts or dedupes — it emits the
 * list exactly as the user leaves it, and the form serializes that same order.
 * Shaped as an antd custom form control: `value` / `onChange` come from `Form.Item`.
 */
export const WeddingPhotosEditor: FC<{
  value?: string[];
  onChange?: (value: string[]) => void;
}> = ({ value = [], onChange }) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const emit = (next: string[]) => onChange?.(next);

  const setAt = (index: number, url: string) =>
    emit(value.map((photo, i) => (i === index ? url : photo)));

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    emit(next);
  };

  return (
    <div className={styles.editor}>
      {value.length === 0 && <span className={styles.empty}>Encara no hi ha cap foto.</span>}

      {value.map((url, index) => {
        const preview = url.trim();
        return (
          <div
            key={index}
            className={`${styles.row}${dragIndex === index ? ` ${styles.dragging}` : ''}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (dragIndex !== null) move(dragIndex, index);
              setDragIndex(null);
            }}
          >
            <span
              className={styles.handle}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragEnd={() => setDragIndex(null)}
              aria-hidden="true"
              title="Arrossega per ordenar"
            >
              <Icons.menu />
            </span>

            {isAbsoluteHttpUrl(preview) ? (
              <img className={styles.thumb} src={imageUrl(preview, 120)} alt="" />
            ) : (
              <span className={styles.thumbEmpty} aria-hidden="true" />
            )}

            <Input
              value={url}
              onChange={(event) => setAt(index, event.target.value)}
              placeholder="https://..."
              maxLength={MAX_WEDDING_PHOTO_URL_LENGTH}
              aria-label={`URL de la foto ${index + 1}`}
            />

            <Space.Compact>
              <IconButton
                icon="moveUp"
                label="Puja"
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              />
              <IconButton
                icon="moveDown"
                label="Baixa"
                disabled={index === value.length - 1}
                onClick={() => move(index, index + 1)}
              />
              <IconButton
                icon="remove"
                label="Elimina la foto"
                danger
                onClick={() => emit(value.filter((_, i) => i !== index))}
              />
            </Space.Compact>
          </div>
        );
      })}

      <Button
        icon={<Icons.create />}
        onClick={() => emit([...value, ''])}
        disabled={value.length >= MAX_WEDDING_PHOTOS}
        block
      >
        Afegir foto
      </Button>
      <span className={styles.counter}>
        {value.length}/{MAX_WEDDING_PHOTOS}
      </span>
    </div>
  );
};

export default WeddingPhotosEditor;
