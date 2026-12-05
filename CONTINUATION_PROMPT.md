Phase 8 is complete.

What was completed:
- Made restore validate backups before replacing the live SQLite database.
- Added a pre-restore rollback copy for failed or successful replacements.
- Added rollback after restore installation or integrity failures.
- Added corrupt-backup coverage proving the live database remains usable.
- Updated health and startup metadata to report Phase 8.
- 13 tests pass.
- Client/server type checks pass.
- Production build passes.
- Verified corrupt restores are rejected while database health remains OK.
- Client/server type checks pass.
- Production build passes.

No further phase is defined in the continuation prompt. Start the next requested phase only with an explicit objective.