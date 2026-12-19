# Serveur

## Bugs

- `src/server.js` sert `/vendor/marked.js` et `/vendor/qrcode.js` avec `res.sendFile(<chemin absolu>)`, qui refuse par défaut un chemin contenant un dossier caché : si le dépôt est cloné sous un dossier commençant par un point (par exemple un worktree sous `.claude/worktrees/`), ces deux routes répondent 404 et la page casse (« marked is not defined »). Piste : `sendFile(file, { dotfiles: "allow" })` ou l'option `root`.
