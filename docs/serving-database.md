# Serving database normalization

## Production verification, 16 December 2026

Migration `20261216112721` added the group catalogue and signup compatibility trigger. Before and after the transaction there were eight teams and zero database signups. Four groups now supply the display order. Every team matched its group, and there were zero unmatched signups. A read through the public REST API returned the same eight team keys in the same order with the deployed query and the new relationship query.

## Relationships

```mermaid
erDiagram
    serving_groups ||--o{ serving_teams : groups
    serving_teams o|--o{ serve_signups : identifies
    serving_groups {
        text name PK
        integer sort_order
    }
    serving_teams {
        uuid id PK
        text team_key UK
        text group_name FK
        integer group_sort "compatibility copy"
        integer team_sort
    }
    serve_signups {
        uuid id PK
        uuid team_id FK
        text team_name "submitted label"
        text team_key "submitted key"
    }
```

## Table assessment

Candidate keys below come from declared constraints. Other dependencies reflect the behavior of the site. Equal sample values alone do not establish a dependency.

| Application table | Candidate keys | Dependencies and decision |
| --- | --- | --- |
| serving_groups | name | Each group name determines its sort order. BCNF. The additional unique pair supports the compatibility foreign key. |
| serving_teams | id, team_key (each independently) | Each identifies a team and its attributes. Group name determines group order across teams. The group catalogue owns this dependency. The physical group_sort copy is a transitional BCNF exception. A composite foreign key and update cascade enforce consistency. Team order belongs to the individual team. |
| serve_signups | id | Each submission determines the submitted contact details, status, and historical team label. The team ID identifies the current team through a join. The recorded label and key are snapshots and can differ across signups after a rename. The dashboard displays the submitted label. The existing nullable FK preserves the submission and its label when a team is deleted. Unlisted legacy labels may have no team ID. |
| believers_classes | id, class_key (independently) | Schedule and duration labels describe a class. No additional determinant is established. |
| events | id | Category, title and venue may recur independently. No dependency among the non-key fields was established. |
| get_in_touch_submissions | id | Names, addresses, messages, prayer details and status describe each submission. Repeated email addresses do not identify a submission or establish a fixed name or phone number. |
| foodbank_profile (repository SQL only) | id, profile_key (independently) | A profile owns its display copy. Committee members and opening-hour slots are formatted content. Independently managing members or sessions would require revisiting atomicity. This table was absent from the inspected project. |

## Application compatibility

The public Serve page uses the team key for its existing Netlify form name and POST fields. The change affects the order query in the serving-team service. It does not add a database write or change recipient routing. Netlify delivery settings remain in Netlify.

The admin team editor reads group choices and ordering from the catalogue. The signup editor suggests visible teams and sends the UUID for a unique name match. It still accepts free text, including historical or unlisted team names. For older requests, an exact existing team key links the signup. The program never guesses a historical match from a similar name. The admin list reads the snapshot, including after the team is removed. Current names can be read by joining serve_signups.team_id to serving_teams.id.

The legacy SQL files under sql/ predate production hardening. In particular, the signup bootstrap contains broader authenticated policies than production. Use the versioned migration for an existing project. Running the bootstrap scripts against production would change policy behavior.

## Migration and rollback

1. For another installation, inspect the current tables, FK actions, grants, RLS policies, counts and migration history. This migration expects the two serving tables. Check for group names with multiple sort orders and review signup keys that have no match.
2. Apply the versioned migration once, before deploying the updated client. It checks counts under lock, fails atomically on conflicting orders, preserves an existing valid signup FK and index, backfills exact-key matches, and lists unmatched signup IDs and keys. Production already records this version.
3. Verify counts, group order and public API reads. Compare old and new team queries with the public role. Check anonymous and ordinary authenticated privileges on signup records. Run security and performance advisors. In a test environment exercise both the legacy and updated clients.
4. Roll back the client by restoring the previous site build. Both database representations remain available for it. An error inside the migration transaction rolls back the transaction. After commit, retain the additive schema during a client rollback. A database reversal would require a reviewed follow-up migration and a current backup.
5. After deployment, check direct SQL consumers, admin code, old bundles and API logs for group_sort usage. Removing the compatibility column requires explicit approval. At that point replace the composite reference with a name-only FK, retire the sort-copy trigger and remove the compatibility column in one migration. The signup snapshots serve a historical purpose independently of this cleanup.

## Access and verification

The migration keeps existing signup grants and RLS policies. Anonymous and ordinary authenticated roles can insert under the existing validation policy, and neither role has SELECT on the live signup table. Database triggers run with caller privileges and use qualified table names. Group metadata is browser-readable. The migration grants no browser write access to groups.

Production currently has no signup-management policy for an individual administrator. The existing client checks for a signed-in session. A browser session alone therefore cannot manage production signup records. The mocked admin UI tests verify application behavior, not privileged production access. This refactor assigns no administrative identities.

Run `npm ci`, `npx playwright install chromium`, `npm test`, `npm run lint`, and `npm run build`. An installed Chromium browser can be selected with CHROMIUM_PATH. The production build includes TypeScript project checks. The original repository had no automated test command.

Six regression tests use an isolated PostgreSQL engine (PGlite) and Chromium with intercepted form and database requests. Coverage includes existing and missing signup FKs, migration rollback, group ordering, both signup write formats, invalid IDs, email validation, row permissions, current and historical names, team deletion, contacted status, signup deletion, and public submissions at widths 390 and 1280. Real notification delivery is outside this test suite.

The post-migration advisors returned the same findings as the baseline: disabled leaked-password protection, six RLS initialization-plan findings, and five unused-index notices. [Password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), [RLS initialization plans](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan), [unused indexes](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).
