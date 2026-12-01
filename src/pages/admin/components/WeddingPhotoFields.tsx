import { FC } from 'react';
import { Divider, Form } from 'antd';
import { WeddingPhotosEditor } from './WeddingPhotosEditor';
import { weddingPhotoRules } from './weddingPhotoFields';

/**
 * Photo list section, shared by the create and update wedding forms. The subheading explains the
 * only non-obvious rule: position in the list is the display order of the public gallery.
 */
export const WeddingPhotoFields: FC = () => (
  <>
    <Divider orientation="left" plain>
      Fotos
    </Divider>
    <Form.Item
      name="photos"
      rules={weddingPhotoRules}
      extra="L'ordre d'aquesta llista és l'ordre de la galeria pública."
    >
      <WeddingPhotosEditor />
    </Form.Item>
  </>
);

export default WeddingPhotoFields;
