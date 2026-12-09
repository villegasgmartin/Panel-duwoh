import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Resend } from 'resend';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export function createResendMailer(apiKey: string, from: string): Mailer {
  const resend = new Resend(apiKey);
  return {
    async send(message) {
      const { error } = await resend.emails.send({ from, ...message });
      // El mensaje de Resend no incluye el cuerpo del email (ni el token).
      if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
    },
  };
}

/** apps/api/.mail/ (está en .gitignore). Igual desde src/lib y desde dist/lib. */
export const LOCAL_MAIL_DIR = fileURLToPath(new URL('../../.mail/', import.meta.url));

/**
 * Desarrollo sin Resend: escribe cada email en un archivo. Avisa por `onSaved` solo el nombre
 * del archivo; el contenido (con el enlace) nunca va al log.
 */
export function createFileMailer(dir: string, onSaved: (file: string) => void): Mailer {
  return {
    async send(message) {
      await mkdir(dir, { recursive: true });
      // Sufijo aleatorio: dos emails en el mismo milisegundo no se pisan.
      const stamp = new Date().toISOString().replaceAll(':', '-');
      const file = `${stamp}-${randomBytes(4).toString('hex')}.txt`;
      const content = `Para: ${message.to}\nAsunto: ${message.subject}\n\n${message.text}\n`;
      await writeFile(`${dir}${file}`, content, { mode: 0o600, flag: 'wx' });
      onSaved(file);
    },
  };
}
