export { QuotaCoordinator } from "./quota.ts";
import { handle } from "./app.ts";
import { maintainNotifications } from "./notifications.ts";
export default {
  fetch(request: Request, env: Record<string, any>, ctx: ExecutionContext) {
    return handle(request, env, {
      waitUntil: (promise) => ctx.waitUntil(promise),
    });
  },
  scheduled(
    _event: ScheduledController,
    env: Record<string, any>,
    ctx: ExecutionContext,
  ) {
    ctx.waitUntil(maintainNotifications(env));
  },
};
