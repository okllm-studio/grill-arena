# Server port.
PORT ?= 4242

# External Public address (named tunnel, reverse proxy…), shown to Players before the local addresses.
# Empty by default: the Facilitator opens Remote access from their page when needed.
# make start URL=https://...
URL ?=

.PHONY: start test install-skill

start:
	GRILL_ARENA_PORT=$(PORT) GRILL_ARENA_PUBLIC_URL=$(URL) node src/main.js

test:
	npm test

# Installs the skill as a symlink to the repository (idempotent). Once linked, a `git pull` is enough to update it.
SKILL_LINK := $(HOME)/.claude/skills/grilling-arena

install-skill:
	@mkdir -p $(dir $(SKILL_LINK))
	@if [ -e "$(SKILL_LINK)" ] && [ ! -L "$(SKILL_LINK)" ]; then echo "$(SKILL_LINK) exists and is not a symlink: remove it first"; exit 1; fi
	@ln -sfn "$(CURDIR)/skill/grilling-arena" "$(SKILL_LINK)"
	@echo "Skill linked: $(SKILL_LINK) -> $(CURDIR)/skill/grilling-arena"
