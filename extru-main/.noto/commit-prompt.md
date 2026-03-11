# Commit Message Guidelines

## Format
Use conventional commits: `type(scope): description`.

## Style Rules
- **Tense**: Imperative/present tense (e.g., "add", "update", "enable", "integrate", "init", "rename", "remove")
- **Capitalization**: Lowercase the first letter of the description.
- **Length**: Generally concise, focusing on the core change.
- **Tone**: Technical and descriptive.

## Commit Types
- `chore`: Maintenance tasks, dependency updates, build process changes, or other non-feature/non-fix tasks.
- `refactor`: Code changes that neither fix a bug nor add a feature (e.g., renaming files).
- `feat`: New features or significant enhancements.

## Scope Usage
Scopes are used to indicate the area of the project affected (e.g., `web`, `ui`, `repo`). Use scopes when the change is specific to a particular part of the project. Omit scope for general repository-level chores.

## Description Patterns
Descriptions start with an action verb in the present tense and clearly state what the commit does and to which part of the project. Be specific about the changes.

## Examples from History
- chore(web): add postinstall script to generate db
- refactor(web): rename route file
- feat(web): enable React Compiler and transpile UI package
- feat(ui): init ui package with components and styles
- chore: init repo