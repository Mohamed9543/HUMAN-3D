/**
 * Who runs this site. The privacy notice shows it to everyone, so use a name and an address you want to be public.
 * While one is empty the notice says so, and `npm run check:deploy` reports it.
 */
export const SITE = {
  operator: 'Mohamed Neffati', // a person or an organization
  contact: 'neffatimohamed3@gmail.com', // an email address that someone reads
  // Where the published site keeps its data. Change these together with render.yaml and docs/DEPLOYMENT.md.
  host: 'Render',
  database: 'MongoDB Atlas',
  area: 'Frankfurt, Germany',
  // Backup copies older than this must be deleted: the notice promises it.
  backupDays: 30,
  // Change this whenever the text of the notice changes.
  updated: '28 December 2026',
};
