import {
  calendarAccountsTable,
  calendarsTable,
  sourceIngestScheduleTable,
  syncStatusTable,
} from "@keeper.sh/database/schema";
import { and, asc, count, eq, inArray, max } from "drizzle-orm";
import { withV1Auth, withWideEvent } from "@/utils/middleware";
import { database } from "@/context";
import { withAccountDisplay } from "@/utils/provider-display";
import { withLastSyncedAt } from "@/utils/account-last-synced";

const GET = withWideEvent(
  withV1Auth(async ({ request, userId }) => {
    const url = new URL(request.url);
    const providerFilter = url.searchParams.get("provider");

    const conditions = [eq(calendarAccountsTable.userId, userId)];

    if (providerFilter) {
      const providers = providerFilter.split(",").filter(Boolean);
      conditions.push(inArray(calendarAccountsTable.provider, providers));
    }

    const accounts = await database
      .select({
        id: calendarAccountsTable.id,
        provider: calendarAccountsTable.provider,
        displayName: calendarAccountsTable.displayName,
        color: calendarAccountsTable.color,
        email: calendarAccountsTable.email,
        accountIdentifier: calendarAccountsTable.accountId,
        authType: calendarAccountsTable.authType,
        needsReauthentication: calendarAccountsTable.needsReauthentication,
        calendarCount: count(calendarsTable.id),
        calendarsRefreshedAt: calendarAccountsTable.calendarsRefreshedAt,
        createdAt: calendarAccountsTable.createdAt,
        lastReadAt: max(sourceIngestScheduleTable.lastSuccessAt),
        lastPushedAt: max(syncStatusTable.lastSyncedAt),
      })
      .from(calendarAccountsTable)
      .leftJoin(calendarsTable, eq(calendarsTable.accountId, calendarAccountsTable.id))
      .leftJoin(sourceIngestScheduleTable, eq(sourceIngestScheduleTable.calendarId, calendarsTable.id))
      .leftJoin(syncStatusTable, eq(syncStatusTable.calendarId, calendarsTable.id))
      .where(and(...conditions))
      .groupBy(calendarAccountsTable.id)
      .orderBy(asc(calendarAccountsTable.createdAt));

    /* API clients get both directions as well as the folded moment the dashboard shows. */
    return Response.json(accounts.map((account) => ({
      ...withAccountDisplay(withLastSyncedAt(account)),
      lastPushedAt: account.lastPushedAt?.toISOString() ?? null,
      lastReadAt: account.lastReadAt?.toISOString() ?? null,
    })));
  }),
);

export { GET };
