import {randomBytes} from 'node:crypto';
import {accountId, hashPassword} from '../server/accounts.js';
import {openStore} from '../server/account-store.js';

const [command, rawId, ...rest] = process.argv.slice(2);
const id = accountId(rawId);
if (rest.length || !id || !['reset', 'delete'].includes(command)) {
  console.error('Usage: node scripts/account.mjs reset|delete ID');
  process.exit(1);
}
if (!process.env.HOOKLINE_DATA_DIR && !process.env.STATE_DIRECTORY) {
  console.error('Set HOOKLINE_DATA_DIR to the account state directory.');
  process.exit(1);
}
if (command === 'reset' && !process.stdout.isTTY) {
  console.error('Run reset in an interactive terminal to receive the temporary password.');
  process.exit(1);
}
let store;
try {
  store = await openStore();
  if (!store.getUser(id)) throw Error();
  if (command === 'reset') {
    const password = randomBytes(18).toString('base64url');
    if (!store.setUser({id, ...await hashPassword(password)})) throw Error();
    process.stdout.write(password + '\n');
  } else if (store.deleteUser(id)) console.log('Account deleted.');
  else throw Error();
} catch {
  console.error('Account operation failed.');
  process.exitCode = 1;
} finally { store?.close?.(); }
