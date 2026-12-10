# Permissions Matrix

| Action | ADMIN | CEO | SUPERVISOR | INSPECTOR |
|---|---|---|---|---|
| user:manage (create/edit/deactivate users) | ✅ | ❌ | ❌ | ❌ |
| catalogue:manage (dispensers, consumables, aliases) | ✅ | ❌ | ❌ | ❌ |
| settings:manage | ✅ | ❌ | ❌ | ❌ |
| import:run | ✅ | ❌ | ❌ | ❌ |
| audit:view | ✅ | ❌ | ❌ | ❌ |
| client:create / edit / archive | ✅ | ❌ | ✅ | ❌ |
| site:create / edit / archive | ✅ | ❌ | ✅ | ❌ |
| area:manage | ✅ | ❌ | ✅ | ❌ |
| installation:manage | ✅ | ❌ | ✅ | ❌ |
| installation:contract (change contract type) | ✅ | ❌ | ❌ | ❌ |
| visit:create / assign | ✅ | ❌ | ✅ | ❌ |
| visit:view:all | ✅ | ✅ | ✅ | ❌ |
| visit:view:own | — | — | — | ✅ |
| inspection:start | — | — | — | ✅ |
| inspection:edit:own | — | — | — | ✅ |
| inspection:review (approve/reject) | ✅ | ❌ | ✅ | ❌ |
| inspection:override (unlock approved) | ✅ | ❌ | ❌ | ❌ |
| alert:acknowledge | ✅ | ❌ | ✅ | ❌ |
| alert:view:all | ✅ | ✅ | ✅ | ❌ |
| alert:view:own_sites | — | — | — | ✅ |
| report:generate | ✅ | ✅ | ✅ | ❌ |
| report:send (email to client) | ✅ | ❌ | ✅ | ❌ |
| dashboard:view:all | ✅ | ✅ | ✅ | ❌ |

**Enforcement:** every API route / server action MUST call `requirePermission(session, '<action>')` (or `requireRole`) in `src/lib/permissions.ts`. Hiding UI is not enough.
