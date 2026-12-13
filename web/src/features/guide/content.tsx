// Isi panduan. Dipisah dari halaman agar mudah diperbarui tanpa menyentuh tata letak.
// Setiap langkah ditulis sampai ke perintah yang bisa disalin, termasuk versi Windows.
import type { ReactNode } from 'react';
import { Hint, Note } from '@/components/ui/Layout';
import { IconAlert } from '@/components/icons';
import { t } from '@/i18n';
import { CodeBlock } from './CodeBlock';
import { rt } from './rich';
import { AgentFlow, KeyMap, KeyPair } from './diagrams';

export interface GuideSection { id: string; title: string; body: ReactNode }

const KEYGEN_WIN = `mkdir $env:USERPROFILE\\.ssh -Force
ssh-keygen -t ed25519 -f "$env:USERPROFILE\\.ssh\\aiops_key" -C "aiops"
# Saat ditanya passphrase: tekan Enter dua kali (kosongkan)`;
const KEYGEN_NIX = `mkdir -p ~/.ssh
ssh-keygen -t ed25519 -f ~/.ssh/aiops_key -C "aiops"
# Saat ditanya passphrase: tekan Enter dua kali (kosongkan)`;
const COPY_PRIV_WIN = `Get-Content "$env:USERPROFILE\\.ssh\\aiops_key" -Raw | Set-Clipboard`;
const COPY_PRIV_MAC = `pbcopy < ~/.ssh/aiops_key`;
const SHOW_PUB_WIN = `Get-Content "$env:USERPROFILE\\.ssh\\aiops_key.pub"`;
const SHOW_PUB_NIX = `cat ~/.ssh/aiops_key.pub`;

const LOGIN = `ssh PENGGUNA_ANDA@IP-SERVER
# contoh: ssh root@203.0.113.10   atau   ssh ubuntu@192.168.1.20`;
const SAME_USER = `mkdir -p ~/.ssh && chmod 700 ~/.ssh
nano ~/.ssh/authorized_keys
# tempel isi aiops_key.pub di baris baru (satu baris penuh), simpan: Ctrl+O, Enter, Ctrl+X
chmod 600 ~/.ssh/authorized_keys`;
const NEW_USER = `sudo adduser --disabled-password --gecos "" aiops
sudo -u aiops -H bash -c 'mkdir -p ~/.ssh && chmod 700 ~/.ssh && touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys'
sudo nano /home/aiops/.ssh/authorized_keys
# tempel isi aiops_key.pub di baris baru, simpan: Ctrl+O, Enter, Ctrl+X`;
const TEST_WIN = `ssh -i "$env:USERPROFILE\\.ssh\\aiops_key" -o IdentitiesOnly=yes PENGGUNA@IP-SERVER "uname -a && uptime"`;
const TEST_NIX = `ssh -i ~/.ssh/aiops_key -o IdentitiesOnly=yes PENGGUNA@IP-SERVER "uname -a && uptime"`;
const NOPASS = `sudo sed -i 's/^#\\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sudo systemctl reload ssh || sudo systemctl reload sshd`;

const ENV_AGENT = `# berkas .env di folder AIOpsAgent
PUBLIC_URL=https://aiops.contoh.com
ALLOWED_HOSTS=localhost,127.0.0.1,aiops.contoh.com`;
const AGENT_CHECK = `systemctl status aiops-agent --no-pager
journalctl -u aiops-agent -n 50 --no-pager
curl -fsS https://aiops.contoh.com/health`;
const AGENT_REMOVE = `systemctl disable --now aiops-agent
rm -f /usr/local/bin/aiops-agent /etc/aiops-agent.json /etc/systemd/system/aiops-agent.service
systemctl daemon-reload`;

export const SECTIONS: GuideSection[] = [
  {
    id: 'mulai', title: t('guide.mulai.title'),
    body: (
      <>
        <p>{rt('guide.mulai.1')}</p>
        <KeyMap />
        <p>{rt('guide.mulai.2')}</p>
        <Hint icon={IconAlert}><span>{rt('guide.mulai.3')}</span></Hint>
        <p>{rt('guide.mulai.4')}</p>
        <ol>
          <li>{rt('guide.mulai.5')}</li>
          <li>{rt('guide.mulai.6')}</li>
          <li>{rt('guide.mulai.7')}</li>
          <li>{rt('guide.mulai.8')}</li>
          <li>{rt('guide.mulai.9')}</li>
          <li>{rt('guide.mulai.10')}</li>
        </ol>
        <p>{rt('guide.mulai.11')}</p>
        <Note>{rt('guide.mulai.12')}</Note>
      </>
    )
  },
  {
    id: 'kunci', title: t('guide.kunci.title'),
    body: (
      <>
        <p>{rt('guide.kunci.1')}</p>
        <h3>{rt('guide.kunci.2')}</h3>
        <ol>
          <li>{rt('guide.kunci.3')}</li>
          <li>{rt('guide.kunci.4')}</li>
          <li>{rt('guide.kunci.5')}</li>
        </ol>
        <p>{rt('guide.kunci.6')}</p>
        <h3>{rt('guide.kunci.7')}</h3>
        <p>{rt('guide.kunci.8')}</p>
        <h3>{rt('guide.kunci.9')}</h3>
        <p>{rt('guide.kunci.10')}</p>
        <KeyPair />
        <p>{rt('guide.kunci.11')}</p>
        <h3>{rt('guide.kunci.12')}</h3>
        <CodeBlock title={t('guide.kunci.13')}>{KEYGEN_WIN}</CodeBlock>
        <h3>{rt('guide.kunci.14')}</h3>
        <CodeBlock title={t('guide.kunci.15')}>{KEYGEN_NIX}</CodeBlock>
        <p>{rt('guide.kunci.16')}</p>
        <h3>{rt('guide.kunci.17')}</h3>
        <p>{rt('guide.kunci.18')}</p>
        <CodeBlock title={t('guide.kunci.19')}>{COPY_PRIV_WIN}</CodeBlock>
        <CodeBlock title={t('guide.kunci.20')}>{COPY_PRIV_MAC}</CodeBlock>
        <p>{rt('guide.kunci.21')}</p>
        <Hint icon={IconAlert}>{rt('guide.kunci.22')}</Hint>
      </>
    )
  },
  {
    id: 'server', title: t('guide.server.title'),
    body: (
      <>
        <p>{rt('guide.server.1')}</p>
        <h3>{rt('guide.server.2')}</h3>
        <p>{rt('guide.server.3')}</p>
        <ol>
          <li>{rt('guide.server.4')}</li>
          <li>{rt('guide.server.5')}</li>
        </ol>
        <CodeBlock title={t('guide.server.6')}>{LOGIN}</CodeBlock>
        <ol start={3}>
          <li>{rt('guide.server.7')}</li>
          <li>{rt('guide.server.8')}</li>
        </ol>
        <h3>{rt('guide.server.9')}</h3>
        <p>{rt('guide.server.10')}</p>
        <CodeBlock title={t('guide.server.11')}>{SHOW_PUB_WIN}</CodeBlock>
        <CodeBlock title={t('guide.server.12')}>{SHOW_PUB_NIX}</CodeBlock>
        <p>{rt('guide.server.13')}</p>
        <CodeBlock title={t('guide.server.14')}>{LOGIN}</CodeBlock>
        <h4>{rt('guide.server.15')}</h4>
        <p>{rt('guide.server.16')}</p>
        <CodeBlock title={t('guide.server.17')}>{SAME_USER}</CodeBlock>
        <h4>{rt('guide.server.18')}</h4>
        <p>{rt('guide.server.19')}</p>
        <CodeBlock title={t('guide.server.20')}>{NEW_USER}</CodeBlock>
        <h4>{rt('guide.server.21')}</h4>
        <p>{rt('guide.server.22')}</p>
        <CodeBlock title={t('guide.server.23')}>{TEST_WIN}</CodeBlock>
        <CodeBlock title={t('guide.server.24')}>{TEST_NIX}</CodeBlock>
        <p>{rt('guide.server.25')}</p>
        <h3>{rt('guide.server.26')}</h3>
        <ul>
          <li>{rt('guide.server.27')}</li>
          <li>{rt('guide.server.28')}</li>
          <li>{rt('guide.server.29')}</li>
        </ul>
        <CodeBlock title={t('guide.server.30')}>{NOPASS}</CodeBlock>
        <Note>{rt('guide.server.31')}</Note>
      </>
    )
  },
  {
    id: 'tambah', title: t('guide.tambah.title'),
    body: (
      <>
        <ol>
          <li>{rt('guide.tambah.1')}</li>
          <li>{rt('guide.tambah.2')}</li>
          <li>{rt('guide.tambah.3')}</li>
          <li>{rt('guide.tambah.4')}</li>
          <li>{rt('guide.tambah.5')}</li>
          <li>{rt('guide.tambah.6')}</li>
        </ol>
        <Note>{rt('guide.tambah.7')}</Note>
      </>
    )
  },
  {
    id: 'ai', title: t('guide.ai.title'),
    body: (
      <>
        <p>{rt('guide.ai.1')}</p>
        <ol>
          <li>{rt('guide.ai.2')}</li>
          <li>{rt('guide.ai.3')}</li>
          <li>{rt('guide.ai.4')}</li>
        </ol>
        <p>{rt('guide.ai.5')}</p>
        <p>{rt('guide.ai.6')}</p>
      </>
    )
  },
  {
    id: 'agen', title: t('guide.agen.title'),
    body: (
      <>
        <p>{rt('guide.agen.1')}</p>
        <Hint icon={IconAlert}><span>{rt('guide.agen.2')}</span></Hint>
        <p>{rt('guide.agen.3')}</p>
        <AgentFlow />
        <h3>{rt('guide.agen.4')}</h3>
        <ul>
          <li>{rt('guide.agen.5')}</li>
          <li>{rt('guide.agen.6')}</li>
          <li>{rt('guide.agen.7')}</li>
        </ul>
        <h3>{rt('guide.agen.8')}</h3>
        <CodeBlock title={t('guide.agen.9')}>{ENV_AGENT}</CodeBlock>
        <h3>{rt('guide.agen.10')}</h3>
        <ol>
          <li>{rt('guide.agen.11')}</li>
          <li>{rt('guide.agen.12')}</li>
          <li>{rt('guide.agen.13')}</li>
          <li>{rt('guide.agen.14')}</li>
          <li>{rt('guide.agen.15')}</li>
        </ol>
        <h3>{rt('guide.agen.16')}</h3>
        <CodeBlock title={t('guide.agen.17')}>{AGENT_CHECK}</CodeBlock>
        <p>{rt('guide.agen.18')}</p>
        <h3>{rt('guide.agen.19')}</h3>
        <CodeBlock title={t('guide.agen.20')}>{AGENT_REMOVE}</CodeBlock>
        <Note>{rt('guide.agen.21')}</Note>
      </>
    )
  },
  {
    id: 'layanan', title: t('guide.layanan.title'),
    body: (
      <>
        <p>{rt('guide.layanan.1')}</p>
        <ul>
          <li>{rt('guide.layanan.2')}</li>
          <li>{rt('guide.layanan.3')}</li>
        </ul>
        <p>{rt('guide.layanan.4')}</p>
      </>
    )
  },
  {
    id: 'lab', title: t('guide.lab.title'),
    body: (
      <>
        <ul>
          <li>{rt('guide.lab.1')}</li>
        </ul>
        <Hint icon={IconAlert}>{rt('guide.lab.2')}</Hint>
      </>
    )
  },
  {
    id: 'playground', title: t('guide.playground.title'),
    body: (
      <>
        <p>{rt('guide.playground.1')}</p>
        <Hint icon={IconAlert}><span>{rt('guide.playground.2')}</span></Hint>
        <h3>{rt('guide.playground.3')}</h3>
        <ul>
          <li>{rt('guide.playground.4')}</li>
          <li>{rt('guide.playground.5')}</li>
          <li>{rt('guide.playground.6')}</li>
          <li>{rt('guide.playground.7')}</li>
        </ul>
        <h3>{rt('guide.playground.8')}</h3>
        <ol>
          <li>{rt('guide.playground.9')}</li>
          <li>{rt('guide.playground.10')}</li>
          <li>{rt('guide.playground.11')}</li>
          <li>{rt('guide.playground.12')}</li>
          <li>{rt('guide.playground.13')}</li>
          <li>{rt('guide.playground.14')}</li>
        </ol>
        <h3>{rt('guide.playground.15')}</h3>
        <ul>
          <li>{rt('guide.playground.16')}</li>
          <li>{rt('guide.playground.17')}</li>
          <li>{rt('guide.playground.18')}</li>
          <li>{rt('guide.playground.19')}</li>
          <li>{rt('guide.playground.20')}</li>
        </ul>
        <Note>{rt('guide.playground.21')}</Note>
      </>
    )
  },
  {
    id: 'masalah', title: t('guide.masalah.title'),
    body: (
      <>
        <ul>
          <li>{rt('guide.masalah.1')}</li>
          <li>{rt('guide.masalah.2')}</li>
          <li>{rt('guide.masalah.3')}</li>
          <li>{rt('guide.masalah.4')}</li>
          <li>{rt('guide.masalah.5')}</li>
          <li>{rt('guide.masalah.6')}</li>
          <li>{rt('guide.masalah.7')}</li>
          <li>{rt('guide.masalah.8')}</li>
        </ul>
        <p>{rt('guide.masalah.9')}</p>
      </>
    )
  }
];
