import { describe, expect, it, vi } from 'vitest';
import { cloudinarySignature, createCloudinary, thumbnailUrl } from './cloudinary.js';

const config = { cloudName: 'duwoh', apiKey: '1234', apiSecret: 'abcd' };

describe('Cloudinary', () => {
  it('firma como Cloudinary: parámetros ordenados más el secreto', () => {
    // Ejemplo de la documentación de Cloudinary (firma de public_id + timestamp).
    expect(
      cloudinarySignature(
        {
          timestamp: 1315060510,
          public_id: 'sample_image',
          eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop',
        },
        'abcd',
      ),
    ).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e');
  });

  it('firma la subida con carpeta y formatos permitidos', () => {
    const storage = createCloudinary(config);
    const signed = storage.signUpload('panel-duwoh/tasks/x', 100);
    expect(signed).toMatchObject({
      cloudName: 'duwoh',
      apiKey: '1234',
      folder: 'panel-duwoh/tasks/x',
    });
    expect(signed.signature).toBe(
      cloudinarySignature(
        { allowed_formats: 'jpg,png,webp,gif', folder: 'panel-duwoh/tasks/x', timestamp: 100 },
        'abcd',
      ),
    );
    expect(JSON.stringify(signed)).not.toContain('abcd');
  });

  it('verifica la firma de la respuesta', () => {
    const storage = createCloudinary(config);
    const good = cloudinarySignature({ public_id: 'a/b', version: 7 }, 'abcd');
    expect(storage.verifyUpload('a/b', 7, good)).toBe(true);
    expect(storage.verifyUpload('a/c', 7, good)).toBe(false);
    expect(storage.verifyUpload('a/b', 7, 'x')).toBe(false);
  });

  it('arma la URL y la miniatura', () => {
    const url = createCloudinary(config).urlFor('panel-duwoh/tasks/x/img', 12, 'png');
    expect(url).toBe(
      'https://res.cloudinary.com/duwoh/image/upload/v12/panel-duwoh/tasks/x/img.png',
    );
    expect(thumbnailUrl(url)).toBe(
      'https://res.cloudinary.com/duwoh/image/upload/c_limit,w_400,q_auto,f_auto/v12/panel-duwoh/tasks/x/img.png',
    );
  });

  it('destroy manda la llamada firmada y falla si Cloudinary falla', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 200 }));
    await createCloudinary(config, fetchFn).destroy('a/b', 50);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe('https://api.cloudinary.com/v1_1/duwoh/image/destroy');
    const body = init?.body as URLSearchParams;
    expect(body.get('signature')).toBe(
      cloudinarySignature({ public_id: 'a/b', timestamp: 50 }, 'abcd'),
    );

    fetchFn.mockResolvedValue(new Response('no', { status: 500 }));
    await expect(createCloudinary(config, fetchFn).destroy('a/b', 50)).rejects.toThrow('500');
  });
});
