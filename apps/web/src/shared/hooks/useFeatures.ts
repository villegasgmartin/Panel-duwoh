import { getFeatures } from '../../api/attachments';
import { useApiData } from './useApiData';

/** ¿Está configurada la subida de imágenes? Mientras carga (o si falla), no. */
export function useUploadsEnabled(): boolean {
  return useApiData(getFeatures, 'features').data?.uploads ?? false;
}
