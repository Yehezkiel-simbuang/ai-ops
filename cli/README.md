# AI Ops Agent

Monitor, set up and maintain your servers with AI. One command, no Docker:

```bash
npx aiops-agent
```

The first run downloads an embedded PostgreSQL, creates an encryption key and an admin password (shown once in the terminal),
starts the web app at <http://127.0.0.1:4317> and opens it in your browser. Your data lives in `~/.aiops-agent`, so restarting keeps everything.

## What you get
- Fleet overview, monitoring and alerts (with an optional agent on each server, or plain SSH checks)
- AI-guided server setup where every change waits for your approval
- Credential vault with rotation reminders, maintenance schedule, CVE checks, website monitoring
- English and Indonesian interface (switch at the top right; English by default)

## Options
```
npx aiops-agent --port 8080            # another port
npx aiops-agent --host 0.0.0.0 --allow my-box.lan   # reachable from other machines
npx aiops-agent --data /srv/aiops      # another data folder (or env AIOPS_HOME)
npx aiops-agent --no-open              # do not open the browser
npx aiops-agent reset-password         # reset the admin password
```

## Requirements
- Node.js 22 or newer
- Not root (PostgreSQL refuses to run as root), and an `ssh` client in PATH (built in on Windows 10/11, macOS, Linux)
- About 150 MB of disk for the database binaries on first install

## Back up
Copy the data folder. `config.json` holds the key that decrypts stored secrets; without it they cannot be recovered.

Source, Docker setup and the full documentation: see the repository.
