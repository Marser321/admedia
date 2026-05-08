import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import { queryAll } from "@/lib/db/query-helpers";
import { webhookEventsRepository } from "@/lib/data";
import { shouldUseInsForgeWebhooks } from "@/lib/webhooks/backend";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";

type WebhookEventRow = {
  id: string;
  type: string;
  locationId: string;
  receivedAt: Date | string | number | null;
  status: string | null;
  attempts: number | null;
};

async function listWebhookEvents(): Promise<WebhookEventRow[]> {
  if (shouldUseInsForgeWebhooks()) {
    const [pending, failed] = await Promise.all([
      webhookEventsRepository.listPending(25),
      webhookEventsRepository.listFailedRetriable(25),
    ]);

    return [...pending, ...failed].map((event: any) => ({
      id: String(event.id),
      type: String(event.type),
      locationId: String(event.location_id),
      receivedAt: (event.received_at as string | null) ?? null,
      status: event.status ? String(event.status) : "pending",
      attempts: Number(event.attempts ?? 0),
    }));
  }

  return await queryAll(
    db.select()
      .from(webhookEvents)
      .orderBy(desc(webhookEvents.receivedAt))
      .limit(50)
  );
}

/**
 * Panel de administración de webhooks entrantes (Phase 26).
 */
export default async function AdminWebhooksPage() {
  const events = await listWebhookEvents();

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Webhook Events</h1>
        <p className="text-muted-foreground">
          Últimos 50 eventos recibidos desde GoHighLevel.
        </p>
      </div>

      <div className="border rounded-lg bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Location ID</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Intentos</TableHead>
              <TableHead>Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                  No se han recibido eventos todavía.
                </TableCell>
              </TableRow>
            ) : (
              events.map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="font-medium">
                    {event.receivedAt
                      ? formatDistanceToNow(new Date(event.receivedAt), { addSuffix: true, locale: es })
                      : "-"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{event.type}</TableCell>
                  <TableCell className="text-xs">{event.locationId}</TableCell>
                  <TableCell>
                    <StatusBadge status={event.status || 'pending'} />
                  </TableCell>
                  <TableCell>{event.attempts}</TableCell>
                  <TableCell>
                    <button className="text-xs text-blue-500 hover:underline">
                      Ver Payload
                    </button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    pending: "secondary",
    processed: "default",
    failed: "destructive",
    ignored: "outline",
  };

  return (
    <Badge variant={variants[status] || "secondary"}>
      {status}
    </Badge>
  );
}
