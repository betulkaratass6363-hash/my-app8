<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## GitHub hesabı ve commit kimliği

Bu depoda commit ve push için yalnızca Betül'ün `betulkaratass6363-hash` GitHub hesabını kullan. Hedef depo `betulkaratass6363-hash/my-app8`. Commit yazarı ve kaydeden kişi Betül'ün GitHub'a bağlı kimliği olmalıdır. Ortamın varsayılan hesabını veya başka bir GitHub hesabını kullanma.

Her yeni çalışma kopyasında commit oluşturmadan önce Betül'ün önceden GitHub hesabıyla eşleşmiş commit'indeki kimliği depo düzeyinde ayarla.

```bash
git config --local user.name betulkaratass6363-hash
git config --local user.email "$(git show -s --format=%ae ae00d3ac5a352671e28d17cca936725295bec1f0)"
```

Referans commit çalışma kopyasında yoksa önce Betül'ün GitHub hesabıyla depo geçmişini al. `gh api user --jq .login` ile oturumdaki hesabı, `git remote get-url origin` ile push hedefini ve `git show -s --format=fuller HEAD` ile commit kimliğini doğrula. Kimlik veya hedef farklıysa push yapmadan önce düzelt.

`main` dalına push sonrası Vercel'in Production dağıtımını ilgili commit üzerinden kontrol et.
