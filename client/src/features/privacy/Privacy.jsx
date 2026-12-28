import { Shell } from '@/components/PageShell';
import { TextLink } from '@/features/account/AccountPage';
import { SITE } from '@/data/site';
import { useTitle } from '@/lib/hooks';

// Each statement here describes code. When you change what is saved, logged or sent, change the notice too:
// browser: store/useStudy.js. Server: models/account.js, lib/session.js, lib/limits.js, modules/users.js, app.js (log).

const Section = ({ title, children }) => (
  <section className="grid gap-x-12 gap-y-3 border-t py-8 md:grid-cols-[14rem_minmax(0,40rem)]" aria-label={title}>
    <h2 className="text-xl">{title}</h2>
    <div className="space-y-3 text-muted-foreground">{children}</div>
  </section>
);

const Facts = ({ items }) => (
  <dl className="space-y-4">
    {items.map(([what, text]) => <div key={what}><dt className="font-medium text-foreground">{what}</dt><dd>{text}</dd></div>)}
  </dl>
);

function Contact() {
  if (!SITE.operator || !SITE.contact) return <p role="note" className="rounded-md border border-warning/50 bg-warning/10 px-3.5 py-2.5 text-foreground">The name and address of the person who runs this site have not been filled in yet.</p>;
  return <p>{SITE.operator} runs this site and is responsible for the data in it. Write to <a href={`mailto:${SITE.contact}`} className="break-words text-foreground underline decoration-border underline-offset-4 hover:text-primary">{SITE.contact}</a> with any question or request about your data.</p>;
}

export default function Privacy() {
  useTitle('Privacy');
  return (
    <Shell>
      <h1 className="text-2xl sm:text-4xl">Privacy</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">You can use HUMAN 3D without an account, and then your progress stays in your browser. With an account, we keep your name, your email address and your learning progress. There is no advertising, and no tracking of visitors.</p>
      <p className="mt-2 mb-8 text-sm text-muted-foreground">Last changed on {SITE.updated}</p>

      <Section title="Who is responsible"><Contact /></Section>

      <Section title="Without an account">
        <p>Your browser keeps the structures you opened, your bookmarks, tours, cards, quiz scores and the days you were active. This is not sent to us. You can erase it on the <TextLink to="/progress">progress page</TextLink>.</p>
        <p>Questions to HUMAN AI are answered inside your browser. They are not sent anywhere and are gone when you close or reload the page.</p>
      </Section>

      <Section title="With an account">
        <Facts items={[
          ['Name and email address', 'To sign you in, and to send you a link if you forget your password. We send no advertising.'],
          ['Password', 'Saved only in a scrambled form (a hash) that cannot be turned back into your password.'],
          ['Learning progress', 'The same records as above and the answers you give in quizzes, so that you find them on every device.'],
          ['Account events', 'When the account was created, each sign-in, password changes, and changes to its role or access. They help to notice misuse.'],
        ]} />
      </Section>

      <Section title="Cookie">
        <p>There is one cookie. It keeps you signed in, and it is set only when you sign in or create an account. It ends when you sign out, or after 30 days without a visit.</p>
      </Section>

      <Section title="Technical data">
        <p>To stop attacks, the server counts requests by internet address. It keeps these counts in memory for up to one hour and does not save them.</p>
        <p>When a request fails, the server’s log notes the time, the address of the page or function, and the error. Our host also handles your internet address to deliver the site, and may keep its own technical logs.</p>
      </Section>

      <Section title="Who can see your data">
        <Facts items={[
          ['Administrators of this site', 'Names, email addresses, roles and account events. They can also reach the database, where the progress is.'],
          ['Educators', 'Quiz results of all accounts together, without names.'],
          ['Companies that run the site for us', `${SITE.host} runs the site and ${SITE.database} keeps the database, both in ${SITE.area}. They are companies from the United States. If you ask for a new password, a mail service delivers the message.`],
        ]} />
        <p>We do not sell your data or give it to anyone else. Links to textbooks and data sources lead to other sites, which have their own rules.</p>
      </Section>

      <Section title="How long we keep it">
        <Facts items={[
          ['Account and progress', 'Until you delete them. For quizzes, the newest 1,000 results.'],
          ['Account events', 'One year.'],
          ['Links for a new password', 'They work for one hour.'],
          ['Backup copies', `Up to ${SITE.backupDays} days. Data you delete can remain in them for that time.`],
        ]} />
      </Section>

      <Section title="Your choices">
        <p>On <TextLink to="/account">your account page</TextLink> you can change your name and password, or delete the account with everything in it. On the <TextLink to="/progress">progress page</TextLink> you can erase your progress and keep the account.</p>
        <p>To get a copy of your data, correct your email address, or object to how your data is used, write to the address at the top. Depending on where you live, you may also complain to your data protection authority.</p>
      </Section>
    </Shell>
  );
}
