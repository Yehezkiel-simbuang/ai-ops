// Gabungan kamus Inggris per fitur. Satu berkas per fitur; kunci diawali nama fitur (mis. 'servers.add').
import { common } from './common';
import { shell } from './shell';
import { overview } from './overview';
import { monitor } from './monitor';
import { incidents } from './incidents';
import { servers } from './servers';
import { inventory } from './inventory';
import { webchecks } from './webchecks';
import { setup } from './setup';
import { chat } from './chat';
import { agent } from './agent';
import { cve } from './cve';
import { auth } from './auth';
import { settings } from './settings';
import { standards } from './standards';
import { tokens } from './tokens';
import { playground } from './playground';
import { loadtest } from './loadtest';
import { guide } from './guide';
import { learn } from './learn';

export const en = { ...common, ...shell, ...overview, ...monitor, ...incidents, ...servers, ...inventory, ...webchecks, ...setup, ...chat, ...agent, ...cve, ...auth, ...settings, ...standards, ...tokens, ...playground, ...loadtest, ...guide, ...learn };
