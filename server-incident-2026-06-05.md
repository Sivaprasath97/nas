# Server Incident & Optimization Report

**Server:** 66.116.233.244 (`66-116-233-244.webhostbox.net`) — AlmaLinux 9.8, cPanel/WHM v134
**Date:** 2026-06-05
**Prepared during:** live root session via WHM Terminal

---

## TL;DR

You asked what was consuming resources and to optimize it. We found two things:

1. **The actual load spike** (15-min load average hit **106**) was the **cPanel nightly backup at 02:00** — but it was made far worse by item 2.
2. **A malware infection** in the `nandhaserviceweb` cPanel account: ~**78 disguised processes** plus PHP webshells and a backdoor SSH key, live for roughly **2 months** (since ~Apr 15).

The malware is now killed and the account suspended. Load dropped from **106 → ~20 and falling** within minutes. 712 MB of junk log reclaimed. **Credential rotation and a clean rebuild of the infected account are still outstanding — your action.**

---

## What was consuming resources

| Source | Impact | Status |
|---|---|---|
| Malware process swarm (~78 procs) in `nandhaserviceweb` | CPU/RAM/network, competing with backup → load 106 | **Killed** |
| cPanel backup at 02:00 (`pigz` compression of every account) | Heavy but normal; self-throttled by `cpuwatch` | Normal — left as-is |
| `public_html/wp-content/debug.log` = **712 MB** | Disk + extra backup-compression load | **Truncated** |
| Legit PM2 Node apps under `nandhainfotech` (vite/esbuild for site.skillradar.in) | Normal dev tooling | Left alone |

After cleanup: 15-min load 106 → 20 → falling; disk 165G/296G (59%).

---

## The malware (incident detail)

**Account:** `nandhaserviceweb` (hosting `chits.nasjewellers.com`, a Node/Express app, plus WordPress sites incl. `nasjewellers.com`).

**Entry vector (most likely):** vulnerable WordPress plugin on `nasjewellers.com` → PHP webshell upload → backdoor SSH key planted → trojaned the Express dependency of the Node app.

**Components found:**
- **Process swarm:** ~78 copies of a Go-compiled binary running from
  `…/chits.nasjewellers.com/server/node_modules/express/lib/middleware/`,
  each renamed to impersonate a real process (`systemd`, `dockerd`, `kubelet`, `sshd`, `nginx`, `mysqld`, `kthreadd`, `ksoftirqd`, `kworker`, `chrome`, `firefox`, `java`, `postgres`, `avahi-daemon`, etc.). All ran from **deleted** binaries (classic hiding).
- **Droppers:** `class.customer` (2.9 MB Go binary), trojaned `init.js` / `query.js` placed inside Express's own middleware folder, so the app launched the swarm on every start and re-dropped + self-deleted the binaries.
- **Webshells:** four `eval($_REQUEST['x'])` shells (obfuscated with `goto`/hex) in
  `~/.caldav/.../addressbook/wp_*.php` and `~/.caldav/wp_qoh8vo.php`, plus `cmd.php`
  hidden in `…/updraftplus/vendor/ralouphie/getallheaders/src/`.
- **Backdoor access:** an `authorized_keys` SSH key + a recorded SSH login from
  **106.205.79.70** (Indian mobile-broadband range; not recognized by owner) on Mar 25.

**Evidence preserved** in `/root/incident-2026-06-05/`:
- `avahi-daemon.bin` (recovered swarm binary) — SHA256 `b52c3f872e12ecb9680952b522b90e989a77a3207464a463fa51c1f9662c8aad`
- `webshells/` (the 5 quarantined PHP shells)
- `nandhaserviceweb.authorized_keys` (removed backdoor key)
- `dump.pm2.quarantine` (PM2 process list)

**Spread check:** no copies of the malware or webshells in any other account. **Contained to `nandhaserviceweb`.**

---

## Actions taken (this session)

- Recovered + preserved the running malware binary as evidence.
- Froze (`pkill -STOP`) then hard-killed (`pkill -KILL`) the whole swarm → **0 processes left**.
- Suspended the `nandhaserviceweb` cPanel account.
- Quarantined PM2's `dump.pm2` (no systemd unit existed, so nothing resurrects on reboot).
- Quarantined 5 PHP webshells and removed the backdoor SSH key.
- Truncated the 712 MB `debug.log`.
- Verified reboot is safe and load is recovering.

---

## Outstanding — YOUR action

**Urgent (credentials — assume everything leaked over the ~2-month breach):**
1. **Root / cPanel password** — change immediately (it was pasted into the chat session). WHM → *Change Root Password*. Switch to SSH keys + disable password login if possible.
2. **`nandhaserviceweb`** account password — change before unsuspending.
3. The chits app's **MySQL password** + any API keys/tokens in its `.env` / `server.js`.
4. Audit **WordPress admin users** on `nasjewellers.com` (and the account's other WP sites) for rogue accounts; rotate all WP admin passwords + secret keys (salts).

**Before unsuspending `nandhaserviceweb`:**
- Treat the account as fully untrusted.
- Rebuild `chits.nasjewellers.com` from clean source; delete and reinstall `node_modules`.
- Reinstall WordPress **core + all plugins/themes** fresh (`wp core download --force`, update everything) **or** restore the whole account from a backup dated **before Apr 15, 2026**.
- Identify and patch the vulnerable plugin that was the entry point. Consider Wordfence/Imunify360.

**Hardening (whole server):**
- Confirm/enable an upload-scanner (ImunifyAV/360 or ClamAV) and a WAF (mod_security/CSF).
- Review `last`/`/var/log/secure` for other logins from `106.205.79.70` or unknown IPs.
- Keep WordPress sites and PHP versions patched (dashboard flagged 2 sites on outdated PHP).

**Backup load (your original question):**
- No change required. cPanel backups already self-throttle via `cpuwatch`; the 106 spike was the malware swarm competing with the 02:00 job. Expect tonight's backup to run at normal load now that the swarm and the 712 MB log are gone.
- If you ever want it lighter: reduce backup retention, or stagger/limit compression in WHM → *Backup Configuration*.

---

## Watch tonight

After ~02:00 tomorrow, check `uptime` — the 15-min load should stay in normal single/low-double digits during the backup window. If it spikes again, re-check for processes running from deleted binaries:

```bash
ls -l /proc/*/exe 2>/dev/null | grep -i deleted
```
