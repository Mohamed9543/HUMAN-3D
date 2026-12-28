import { z } from 'zod';

const isLocal = (url) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);

const Port = z.coerce.number().int().min(1).max(65535).optional();

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().optional(),
  PORT: Port,
  API_PORT: Port,
  MONGODB_URL: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://').optional(),
  APP_URL: z.url({ protocol: /^https?$/ }).optional(),
  // Set by Render to the address it gave the service.
  RENDER_EXTERNAL_URL: z.url({ protocol: /^https?$/ }).optional(),
  SMTP_URL: z.string().regex(/^smtps?:\/\//, 'must start with smtp:// or smtps://').optional(),
  MAIL_FROM: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  LOG_LEVEL: z.enum(['silent', 'fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
}).transform(({ RENDER_EXTERNAL_URL, ...env }) => ({ ...env, APP_URL: env.APP_URL ?? RENDER_EXTERNAL_URL })).superRefine((env, ctx) => {
  if (env.SMTP_URL && !env.MAIL_FROM) ctx.addIssue({ code: 'custom', path: ['MAIL_FROM'], message: 'is required with SMTP_URL, and must be an address your mail service lets you use' });
  if (env.NODE_ENV !== 'production') return;
  for (const name of ['MONGODB_URL', 'APP_URL']) if (!env[name]) ctx.addIssue({ code: 'custom', path: [name], message: 'is required in production' });
  if (env.APP_URL && !env.APP_URL.startsWith('https:') && !isLocal(env.APP_URL)) ctx.addIssue({ code: 'custom', path: ['APP_URL'], message: 'must use https in production' });
});

/** Reads the settings, or throws one message that lists everything that is wrong. */
export function readConfig(source = process.env) {
  // A line such as SMTP_URL= in .env means "not set".
  const parsed = Env.safeParse(Object.fromEntries(Object.entries(source).filter(([, v]) => v !== '')));
  if (!parsed.success) throw new Error(`Invalid settings:\n${parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n')}`);
  const env = parsed.data;
  const production = env.NODE_ENV === 'production';
  const appUrl = new URL(env.APP_URL ?? 'http://localhost:5173').origin;
  return {
    production,
    host: env.HOST ?? (production ? '0.0.0.0' : '127.0.0.1'),
    // Hosts set PORT in production. In development, tools set it for the app itself, so it must not move the API.
    port: env.API_PORT ?? (production ? env.PORT : null) ?? 4000,
    mongoUrl: env.MONGODB_URL ?? 'mongodb://127.0.0.1:27017/human3d',
    appUrl,
    https: appUrl.startsWith('https:'),
    smtpUrl: env.SMTP_URL ?? null,
    mailFrom: env.MAIL_FROM ?? 'HUMAN 3D <no-reply@localhost>',
    trustProxy: env.TRUST_PROXY,
    logLevel: env.LOG_LEVEL,
  };
}
