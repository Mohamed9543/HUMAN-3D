import mongoose from 'mongoose';
import { readConfig } from './config.js';
import { logEvent, User } from './models/account.js';

// The first administrator cannot be named from the website, only by someone who can run commands on the server.
const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run admin -- person@example.com');
  process.exit(1);
}
await mongoose.connect(readConfig().mongoUrl);
const user = await User.findOneAndUpdate({ email }, { role: 'SUPER_ADMIN' }).lean();
if (user) {
  await logEvent(user, 'role-changed', { detail: `${user.role} to SUPER_ADMIN, from the command line` });
  console.log(`${email} is now SUPER_ADMIN.`);
} else {
  console.error(`No account uses ${email}. Create it on the website first.`);
  process.exitCode = 1;
}
await mongoose.disconnect();
