# Video Make repository layout

Video Make owns the single Git repository at the checkout root. ClipForge and OpenMotion are internal source modules, not submodules or independent nested repositories. Run Git status, diff, commit and push from the root. Preserve module licenses and upstream attribution.

| Location | Responsibility | Commands from repository root |
| --- | --- | --- |
| `clipforge/` | ClipForge application and plugin integrations | `pnpm --dir clipforge dev`, `pnpm --dir clipforge test` |
| `openmotion/` | Motion templates, Studio and rendering engine | `npm --prefix openmotion run dev`, `npm --prefix openmotion run mcp` |
| Root `src/`, `integrations/`, `package.json` | Existing legacy ClipForge application entry point | `pnpm dev`, `pnpm test` |
| `test6/`, `scripts/gate-video-prompt.mjs` | Video production workflows and mandatory prompt gate | Follow root AGENTS.md before any paid generation |

## Existing application duplication

The root application and `clipforge/` are currently separate working copies with meaningful source differences. Root commands still operate on the root application; module commands operate on the module. Repository consolidation does not merge their implementations or redirect running services.

Do not copy changes blindly between them or delete either application tree. A later application migration must reconcile source differences, plugin integrations, runtime data locations, installed launch commands and build configuration before removing the legacy root entry point.

## Repository metadata and recovery

Do not create nested `.git` directories or add renamed Git metadata such as `.git.moved` to source control. Ignore rules do not disable an existing nested repository in an editor.

The consolidation preserved both nested repositories in ignored local `.repository-backups/<timestamp>/*-git.tar` archives with a `manifest.json` recording their HEAD revisions. Every archived regular file was SHA-256 checked against the original before the nested metadata was removed. These local backups are not part of a clone and should be retained until their history is no longer needed.

For history inspection, extract a selected archive into a separate temporary directory outside this checkout and use `git --git-dir=<temporary-directory>/.git log`. Do not restore nested `.git` directories into the modules during normal development.

The accidental tracked `clipforge/.git.moved/` files are removed from the current index; old commits remain unchanged. This cleanup does not rewrite shared history or publish changes.

## Module issue tracking

Track unresolved ClipForge and OpenMotion work, verification criteria and resolution evidence in [the module issue tracker](module-issues.md).
