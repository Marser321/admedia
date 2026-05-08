# PHASE 32 — Customer Onboarding Playbook

> **Estado**: 📋 ready (playbook ejecutable + microtareas para automatizar)
> **Predecesoras**: PHASE-30 (sistema en prod), PHASE-23 (OAuth real)
> **Owner sugerido**: humano (Mario / equipo de éxito) + L1/L2 para automatizaciones

---

## 🎯 Contexto

Hoy onboardear un cliente requiere 30+ minutos de Mario haciendo pasos manuales. A escala (10+ clientes/mes) eso no sirve. Esta fase tiene 2 partes:

**Parte A — Playbook manual** (lo que se hace HOY): para que cualquier persona del equipo pueda onboardear sin Mario.

**Parte B — Microtareas de automatización**: convertir el playbook en flow de self-service. Reduce tiempo a < 10 min sin intervención humana.

---

## 🟢 Parte A — Playbook manual (ejecutable HOY)

### Paso 1: pre-call con el cliente (15 min)

**Quién**: Mario (o sales person).

**Qué pedirle**:
1. ¿Qué rubro? (migratorio, inmobiliaria, gimnasios, reparación crédito, otro)
2. ¿Tiene cuenta GHL activa? Si NO → vender + activarle GHL primero.
3. ¿Tiene 1 sub-cuenta de GHL para arrancar o varias?
4. ¿Quién va a usar la herramienta? (¿él solo, su equipo, sus clientes finales?)
5. ¿Marketing level (D-15)?: básico / intermedio / avanzado.

**Output**: ficha del cliente en `docs/customers/<slug>.md`:
```md
# Cliente: <Nombre>

- Rubro: migratorio
- locationId: <pendiente — viene del OAuth>
- Marketing level: intermedio
- Usuarios: 3 (mario@cliente.com, op1@cliente.com, op2@cliente.com)
- Snapshot pre-seleccionado: migratorio v2
- Notas: cliente friendly, OK con bugs piloto
- Fecha onboarding: 2026-XX-XX
```

---

### Paso 2: enviar invitación (5 min)

**Email template** (guardar en `docs/customers/email-templates/welcome.md`):

```
Asunto: 🚀 Bienvenida a Inteligencia GHL

Hola <nombre>,

Listo para conectar tu sub-cuenta GHL con nuestra plataforma de inteligencia.

Hacé click acá para autorizar:
👉 https://<dominio>/login?provider=ghl

Pasos:
1. Click en el link → te lleva a GHL
2. Seleccioná tu sub-cuenta
3. Aprobá los permisos (los necesitamos para automatizar)
4. Te redirige a tu dashboard listo para usar

Tarda 2 minutos.

Cualquier problema, respondé este email.

Mario
```

**Acceptance**: cliente recibe email + click en link.

---

### Paso 3: cliente autoriza OAuth GHL (cliente lo hace solo)

El cliente:
1. Click → llega a `https://services.leadconnectorhq.com/oauth/chooselocation`
2. Selecciona su sub-cuenta
3. Aprueba scopes (contacts, opportunities, calendars, etc.)
4. GHL redirige a `https://<dominio>/api/auth/callback/ghl`
5. Sistema crea row en `user` con `role="client"`, `locationId=<el de su sub-cuenta>`, tokens encriptados.
6. Sistema redirige al cliente a `/` (chat).

**Si falla**:
- "redirect_uri_mismatch" → revisar config de marketplace app.
- "scopes denegados" → cliente desmarcó algún scope obligatorio. Pedirle reintentar.

**Acceptance**: cliente loguea + ve `/` sin error.

---

### Paso 4: primer engagement (cliente solo, monitoreado)

**Email follow-up automático** (cron) — enviar 30 min después del primer login si NO hubo conversación:

```
¿Necesitás ayuda para empezar? Probá decirle al chat:

• "Listá mis contactos de los últimos 30 días"
• "Mostrame los workflows activos"
• "Desplegá el snapshot migratorio en mi cuenta"

Cualquier pregunta, respondé este email.
```

**Mario monitorea desde `/admin`**:
- `/admin` → ver count de usuarios activos.
- `/admin/security` → ver evento `login_success` del cliente.
- `/cases` filtro por su locationId → ver primera conversación.

**Acceptance**: cliente envía 1+ mensaje en su primera sesión.

---

### Paso 5: deployment del primer snapshot (Mario asiste si pide ayuda)

Si el cliente NO se anima a hacerlo solo, Mario en sesión compartida:
1. Login como internal en `/admin`.
2. Cambiar contexto al `locationId` del cliente.
3. Ir a `/snapshots`.
4. Seleccionar snapshot del rubro acordado.
5. Click "Personalizar" → ajustar nombre + 2-3 fields al gusto del cliente.
6. Click "Guardar como custom".
7. Click "Desplegar" → confirmar.
8. Esperar resultado:
   - Items `applied` (custom_fields, tags, pipelines, KB) → automático ✅
   - Items `manualRequired` (workflows, forms) → checklist al cliente.
9. Email al cliente con el checklist manual:
   ```
   Configuré el 80% automáticamente. Te quedan 5 minutos manuales en GHL:

   1. Crear workflow "Recordatorio docs faltantes":
      - Trigger: Tag "documentacion-pendiente" agregado
      - Wait: 3 días
      - Send SMS: "Hola {{contact.name}}, recordá traernos: {{custom.documentos_faltantes}}"

   2. ... (resto del checklist)

   Cualquier duda, mostráme tu pantalla y lo configuramos juntos.
   ```

**Acceptance**: snapshot desplegado + cliente tiene su CRM operativo.

---

### Paso 6: check-in 24h y 7d

**24h después**: Mario envía:
```
¿Cómo te fue ayer? ¿Lograste configurar los workflows manuales?
```

**7d después**:
```
Llevás una semana usando el sistema.
- ¿Qué te resulta útil?
- ¿Qué frustra?
- ¿Detectaste algo que falte?

Tu feedback ayuda a mejorar el producto para vos y otros.
```

**Acceptance**: respuestas guardadas en `docs/customers/<slug>.md` sección "feedback".

---

## 🟡 Parte B — Microtareas para automatizar el playbook

> Estas microtareas convierten el flujo manual en self-service.

### T-32.1 [L1] — Email templates y storage

**Archivos**:
- `docs/customers/email-templates/welcome.md`
- `docs/customers/email-templates/follow-up-30min.md`
- `docs/customers/email-templates/check-in-24h.md`
- `docs/customers/email-templates/check-in-7d.md`

5 templates con placeholders `{{nombre}}`, `{{snapshot_link}}`, etc. + variables documentadas.

**Acceptance**: 5 archivos creados.

---

### T-32.2 [L2] — Cron de follow-up automático

**Archivo nuevo**: `apps/web/src/app/api/cron/customer-follow-up/route.ts`

**Lógica**:
- Cada hora, revisar usuarios:
  - **30min sin chat después de signup** → enviar `follow-up-30min`.
  - **24h después de signup** → enviar `check-in-24h`.
  - **7d después de signup** → enviar `check-in-7d`.
- Marcar en DB que cada email fue enviado para no repetir.

Schema additions:
```ts
export const customerEvents = sqliteTable("customer_event", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => users.id),
  type: text("type").$type<"signup" | "first_chat" | "first_deploy" | "email_followup_30min" | "email_check_24h" | "email_check_7d" | "feedback_received">().notNull(),
  metadata: text("metadata"),  // JSON
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});
```

**Email sender**: usar Resend, Postmark, o SES (Mario decide proveedor — recomendar Resend por simpleza).

Schedule en `vercel.json`: `"schedule": "0 * * * *"` (cada hora).

**Acceptance**:
- Tabla creada.
- Cron envía emails en sandbox primero (env `EMAIL_SANDBOX=true` redirige todo a Mario).
- Después de validar, switch a prod.

---

### T-32.3 [L2] — Wizard de onboarding en `/welcome`

**Archivo nuevo**: `apps/web/src/app/[locale]/welcome/page.tsx`

Página post-OAuth callback (redirige aquí en vez de `/`):

**Steps visuales** (Stepper component):
1. **¡Bienvenido!** (1 click "Continuar")
2. **Seleccioná tu rubro** (4 cards con preview: migratorio, inmobiliaria, gimnasios, crédito)
3. **Marketing level** (3 cards: básico/intermedio/avanzado con explicación)
4. **Personalizar snapshot** (opcional — click "Hacer ahora" o "Después")
5. **Listo!** → redirect a `/`

Persistir respuestas en `users` table (campos nuevos: `niche`, `marketingLevel`, `onboardedAt`).

**Acceptance**:
- Cliente nuevo después de OAuth ve `/welcome` (no `/`).
- Cliente existente ve `/` directo.
- Respuestas guardadas en DB.

---

### T-32.4 [L1] — Snapshot pre-seleccionado por rubro

**Archivo a editar**: `apps/web/src/app/[locale]/welcome/page.tsx` (de T-32.3)

Después del paso 2 (rubro elegido), pre-seleccionar el snapshot correspondiente para que el step 4 sea más rápido:
- Migratorio → pre-deploy de `migratorio` con confirmación opcional
- Inmobiliaria → idem
- Gimnasios → idem
- Crédito → idem

Botón grande: "Configurar mi CRM ahora" (ejecuta deploy del snapshot del rubro elegido + muestra `manualRequired` checklist).

**Acceptance**: 1 click en welcome wizard genera CRM operativo.

---

### T-32.5 [L2] — Vista admin de pipeline de onboarding

**Archivo nuevo**: `apps/web/src/app/[locale]/admin/onboarding/page.tsx`

Tabla con todos los users `role="client"`:
- Email, locationId, fecha signup
- Status:
  - 🟡 Signed up (no entró aún)
  - 🟢 Active (>= 1 chat)
  - 🟠 Stalled (>3 días sin actividad)
  - ⚪ Onboarded (deployó >=1 snapshot)
- Acciones: "Re-enviar email", "Marcar onboardeado manualmente", "Ver chat"

Endpoint: `GET /api/admin/onboarding` que joinea users + customer_events.

**Acceptance**: Mario ve pipeline visual + actúa sobre stalled clients.

---

### T-32.6 [L1] — Tutorial interactivo en chat (primer mensaje)

**Archivo a editar**: `apps/web/src/app/api/chat/route.ts` o el SOUL.md

Cuando un cliente con `onboardedAt = null` envía su primer mensaje, el agente responde con tutorial inline:

```
¡Hola <nombre>! Bienvenido a tu asistente GHL.

Veo que es tu primera vez. Te muestro qué puedo hacer:

📊 **Listar y crear**: contactos, oportunidades, tareas
🔄 **Configurar**: workflows (con guía manual), custom fields, pipelines
📦 **Snapshots**: instalar configuraciones completas por rubro
📚 **Aprender**: respuestas tutoriales sobre cómo configurar GHL

Probá:
> "Mostrame mis pipelines"
> "Desplegá el snapshot <rubro>"
> "¿Cómo creo un workflow de seguimiento?"

¿Por dónde querés empezar?
```

**Lógica**:
- Si `user.onboardedAt = null` y `messages` count = 0 en su locationId → inyectar tutorial al SOUL.md como context.
- Después del primer mensaje, marcar `onboardedAt = now()`.

**Acceptance**: primer mensaje genera respuesta tutorial.

---

## 📦 Definition of Done

**Parte A (manual)** — al cerrar:
- [ ] Email templates en `docs/customers/email-templates/`
- [ ] Mario onboardeó 3 clientes piloto siguiendo el playbook
- [ ] Tiempo medido < 30 min/cliente con asistencia humana

**Parte B (automatización)** — al cerrar:
- [ ] T-32.1 a T-32.6 completas
- [ ] Self-service: cliente nuevo desde click email hasta CRM operativo en < 15 min sin intervención humana
- [ ] Vista admin/onboarding muestra pipeline real
- [ ] Cron envia 5 emails en sandbox sin errores

---

## 📊 Resumen ejecutivo

| Microtarea | Owner | Tiempo | Bloqueantes |
|---|---|---|---|
| T-32.1 email templates | L1 | 1.5h | — |
| T-32.2 cron follow-up | L2 | 3h | T-32.1 |
| T-32.3 wizard /welcome | L2 | 4h | — |
| T-32.4 snapshot pre-select | L1 | 1.5h | T-32.3 |
| T-32.5 admin onboarding | L2 | 2.5h | T-32.2 |
| T-32.6 tutorial inline chat | L1 | 1h | T-32.3 |

**Total Part B**: ~13.5h.

**Orden**: T-32.1 → T-32.3 → T-32.6 → T-32.4 → T-32.2 → T-32.5.

## ⚠️ Anti-patrones

- ❌ Saltar Parte A → automatizar antes de validar el flujo manual.
- ❌ Onboardear 10 clientes el primer día → si rompe, hay 10 quejas.
- ❌ Email transaccional sin proveedor (SMTP raw) → llegan a spam.
- ❌ Tutorial inline muy largo → el cliente se aburre.
- ❌ Wizard que no se puede skipear → usuarios power se frustran.
