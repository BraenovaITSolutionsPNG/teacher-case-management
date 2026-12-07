# MEAN Stack Migration Status

## Completed
- Express server serving tRPC + Supabase auth + static Angular build.
- Angular client scaffold with Supabase + tRPC clients.
- Login form ported and styled with project assets.
- Supabase retained as database/auth.
- Legacy Next.js/React code removed.

## Remaining work (feature parity)
Port React views/components to Angular:
- Views: Home, CaseRegister, CaseDetail, NewCase, Reports, Admin, Settings, Guide, NotFound
- Shared components: CaseMonitoringBoard, DashboardCharts, DirectorDesk, StatCards, StatusTag, PageHeader/PageShell, CardPanel, DataTable, DashboardLayout, and ~70 UI primitives
- Replace React hooks with Angular services using TrpcService.
- Replace TanStack Query with Angular signals/RxJS.

## Recommended approach
1. Port shared UI primitives first.
2. Port one view at a time, starting with Home.
3. Add Angular routing + auth guards.
4. Build and deploy.
