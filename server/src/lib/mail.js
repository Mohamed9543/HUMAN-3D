import nodemailer from 'nodemailer';

/** Sends mail through SMTP, or in development writes it to the log. `delivery` is null when neither is possible. */
export function createMailer({ smtpUrl, mailFrom, production }, logger) {
  if (smtpUrl) {
    const transport = nodemailer.createTransport(smtpUrl);
    return { delivery: 'email', send: (message) => transport.sendMail({ from: mailFrom, ...message }) };
  }
  if (production) return { delivery: null };
  return { delivery: 'log', send: async ({ subject, text }) => logger.info(`No SMTP_URL, so this mail was not sent.\n${subject}\n\n${text}\n`) };
}
