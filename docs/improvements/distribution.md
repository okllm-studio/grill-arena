# Distribution : rendre grill-arena utilisable par des non-informaticiens

Constat : installer grill-arena suppose un profil développeur : cloner le dépôt, `npm install`, `make install-skill`, puis Claude Code. En séance, `/grilling-arena` suffit (le skill démarre le serveur et ouvre la page Animateur, l'Accès à distance s'ouvre depuis cette page, `docs/specs/remote-access.md`). Plusieurs testeurs voudraient l'utiliser eux-mêmes.

## Questions à trancher (dépendent du public visé)

- Quels systèmes utilisent-ils (Windows, Mac, Linux) ? Ont-ils déjà Claude Code ou Claude Desktop, avec un abonnement qui l'inclut ?
- Grillent-ils un dépôt de code, ou des documents ? Voir [Mode documents](mode-documents.md).
- Qui anime : toujours une personne formée, ou n'importe qui ?

## Améliorations

Les pistes vont de la moins chère à la plus radicale. La 2 suppose la 1 ; la 3 est indépendante.

1. **Plugin Claude Code.** Le dépôt devient une marketplace (`/plugin marketplace add okllm-studio/grill-arena`, puis `/plugin install`) qui livre le skill et le serveur ensemble. Le serveur est bundlé en un seul fichier (esbuild) : plus de `npm install` ni de `make`. Node.js reste nécessaire, alors que l'installateur natif de Claude Code ne l'installe pas. Deux options : documenter l'installation de Node, ou compiler un exécutable par plateforme (`bun build --compile`, Node SEA), ce qui demande une CI. Il faut aussi vérifier que le skill marche sous Windows et Mac (`curl`, chemins, symlink).
2. **Claude Desktop.** L'onglet Code de Claude Desktop charge les mêmes plugins. Une fois la piste 1 faite, l'utilisateur ne voit plus aucun terminal. C'est probablement le meilleur rapport effort/gain. Variante sans plugin : une extension Claude Desktop (`.mcpb`, installée en un clic, Node fourni par l'application) qui expose le serveur comme serveur MCP ; elle demande un skill réécrit en outils MCP.
3. **Service hébergé et connecteur MCP distant.** Rien à installer, utilisable depuis claude.ai. C'est un autre produit : plusieurs organisations, authentification, données des Sessions hébergées chez nous, coût d'hébergement, attente longue (`?wait=1`) difficile à faire passer par MCP, et plus d'écriture dans le dépôt grillé. À envisager seulement si le public n'a pas Claude Code, ou s'il grille autre chose que des dépôts.
