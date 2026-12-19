# Mode documents : grilling sur des documents plutôt que sur un dépôt de code

Constat : le serveur, les pages, les votes, le Consensus, le Résumé et l'Accès à distance ne dépendent pas du code grillé. Seul le skill (`skill/grilling-arena/SKILL.md`) est orienté code : il lit un dépôt, s'appuie sur `domain-modeling`, `GLOSSARY.md` et les ADR, écrit le Résumé dans `docs/specs-to-implement/` et enchaîne sur `to-spec`. Des sujets sans dépôt (organisation, stratégie, décision d'équipe, document à réviser) pourraient être grillés à partir de documents locaux ou présents dans claude.ai (Projet, Drive, Notion, docs claude.ai).

À cadrer par une Session de grilling-arena avec les utilisateurs concernés.

## Questions à trancher

- Public : les mêmes personnes sur d'autres sujets, ou des non-développeurs ? La réponse fixe le canal (Claude Code, Claude Desktop, connecteur hébergé ; voir [Distribution](distribution.md)).
- Entrée : dossier local, Projet claude.ai, Drive, autre ?
- Livrable : Résumé, liste de décisions, vocabulaire relevé, document révisé ? Où est-il écrit ?
- Forme : un second skill qui pilote le même serveur (peu coûteux, permet de tester le besoin), un mode du même outil, ou un outil séparé avec son nom ?
