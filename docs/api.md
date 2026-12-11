# CareerPilot API

The base path is `/api`. Browsers use the same origin for the app and the API. For Postman, choose the matching `baseUrl` and `origin` variables. For example use `http://localhost:3000` for both when Express serves the built frontend. Keep the Postman cookie jar enabled. Write requests require `Origin` and `X-CSRF-Protection: 1`.

Success uses `{ "success": true, "data": ... }`. Errors use `{ "success": false, "message": "..." }`. Successful deletes return `200` with `data: null`. Invalid input returns `400`, failed authentication returns `401`, a rejected origin or CSRF check returns `403`, missing or unowned resources return `404`, and conflicts return `409`.

| Resource | Paths following `/api` |
| --- | --- |
| Health | GET `/health` |
| Authentication | POST `/auth/register`, `/auth/login`, `/auth/logout`. GET `/auth/me` |
| Applications | GET and POST `/applications`. GET, PUT, DELETE `/applications/:id`. GET `/applications/stats` and `/applications/:id/history` |
| Interviews | GET and POST `/interviews`. PUT and DELETE `/interviews/:id` |
| Follow-ups | GET and POST `/follow-ups`. GET `/follow-ups/suggestions`. PUT and DELETE `/follow-ups/:id` |
| Analytics | GET `/analytics` |

Use `search`, `status`, and `sort=newest|oldest` on the application list. Stats, analytics, and suggestions take an optional IANA `timeZone` query value and default to UTC. Send interviews with an ISO timestamp and offset. Send applied and reminder dates as `YYYY-MM-DD`.

For board moves, send a PUT with the new `status` and include `applied_date` if moving a dateless Saved application. The same endpoint accepts the full editable application. Reminders take `reminder_at` on reschedule or `{ "is_completed": true }` on completion.
