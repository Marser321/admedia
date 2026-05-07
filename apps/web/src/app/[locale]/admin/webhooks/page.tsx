import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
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

/**
 * Panel de administración de webhooks entrantes (Phase 26).
 */
export default async function AdminWebhooksPage() {
  const events = await db.select()
    .from(webhookEvents)
    .orderBy(desc(webhookEvents.receivedAt))
    .limit(50);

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
              events.map((event: any) => (
                <TableRow key={event.id}>
                  <TableCell className="font-medium">
                    {formatDistanceToNow(new Date(event.receivedAt), { addSuffix: true, locale: es })}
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
