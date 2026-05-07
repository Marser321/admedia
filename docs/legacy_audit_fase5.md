# Auditoría de OPENGRAVITY — Fase 5 (Motor Proactivo)

> **Objetivo**: Mapear todas las funciones legacy (`gravity-server.js`) que aún dependen del *legacy bridge* hacia su implementación final como Skills formales del nuevo `SkillsRegistry`.

## Resumen de Mapeo

El objetivo de la Fase 5 es llevar el conteo de *Legacy Bridge* a cero (0) y completar el arsenal GHL.

### 1. Mensajería y Conversaciones (`messaging.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `get_conversations` | `list_conversations` | `GET /conversations/search` |
| `send_message` | `send_message` | `POST /conversations/messages` |
| `sendSplitMessage` | `send_message_split` | (Lógica interna con múltiples requests) |

### 2. Tareas de Contacto (`tasks.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `get_contact_tasks` | `list_contact_tasks` | `GET /contacts/{id}/tasks` |
| `create_task` | `create_task` | `POST /contacts/{id}/tasks` |
| `update_task` | `update_task` | `PUT /contacts/{id}/tasks/{taskId}` |
| `delete_task` | `delete_task` | `DELETE /contacts/{id}/tasks/{taskId}` |

### 3. Contactos (Core) (`contacts.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `search_contacts` | `search_contacts` | `GET /contacts/` |
| `get_contact` | `get_contact` | `GET /contacts/{id}` |
| `create_contact` | `create_contact` | `POST /contacts/` |
| `update_contact` | `update_contact` | `PUT /contacts/{id}` |
| `delete_contact` | `delete_contact` | `DELETE /contacts/{id}` |

### 4. Notas (`notes.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `add_contact_note` | `create_note` | `POST /contacts/{id}/notes` |
| `create_note` | (Merge con la anterior) | `POST /contacts/{id}/notes` |

### 5. Usuarios y Asignación (`users.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `get_users` | `list_users` | `GET /users/` |
| `assign_lead` | `assign_user_to_contact` | (Lógica de actualización de contacto o endpoint de asignación) |

### 6. Reputación (Reviews) (`reviews.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `get_reviews` | `list_reviews` | `GET /reviews/search` |
| `send_review_request` | `send_review_request` | `POST /reviews/request` |

### 7. Finanzas (Facturación y Pagos) (`invoices.ts`, `products.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `create_invoice` | `create_invoice` | `POST /invoices/` |
| `get_invoices` | `list_invoices` | `GET /invoices/` |
| `get_agency_products` | `list_products` | `GET /products/` |
| `get_subscriptions` | `list_subscriptions` | `GET /payments/subscriptions` |

### 8. Marketing y Funnels (`funnels.ts`, `social.ts`, `campaigns.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `get_social_accounts` | `list_social_accounts` | `GET /social-media/accounts` |
| `create_social_post` | `create_social_post` | `POST /social-media/posts` |
| `get_funnels` | `list_funnels` | `GET /funnels/` |
| `get_funnel_pages` | `list_funnel_pages` | `GET /funnels/{id}/pages` |
| `get_campaigns` | `list_campaigns` | `GET /campaigns/` |
| `get_links` | `list_links` | `GET /links/` |
| `get_media_library` | `list_media_library` | `GET /media/` |

### 9. Webhooks Personalizados (`webhooks.ts`)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `list_webhooks` | `list_custom_webhooks` | `GET /custom-webhooks/` |
| `create_webhook` | `create_custom_webhook` | `POST /custom-webhooks/` |
| `delete_webhook` | `delete_custom_webhook` | `DELETE /custom-webhooks/{id}` |

### 10. Otros (Contexto, Config, Cursos)
| Función Legacy | Nueva Skill Formal | Endpoint GHL |
|---|---|---|
| `get_opportunity` | `get_opportunity` | `GET /opportunities/{id}` |
| `get_courses` | `list_courses` | `GET /courses/` |
| `get_location_details` | `get_location_details` | `GET /locations/{id}` |
| `read_business_context` | (Remover - reemplazado por KNOWLEDGE.md y RAG) | N/A |
| `get_contact_history` | (Remover - reemplazado por historial en DB) | N/A |

## Motor Proactivo (Reemplazos Arquitectónicos)
Las siguientes funciones legacy no se migrarán 1:1 como Skills accesibles para Gemini, sino que se integrarán en el Runtime o la lógica de Cron/Webhooks:
- `generateAlert` -> Reemplazado por el Proactive Agent inyectando alertas en el chat.
- `sendDailyBriefing` -> Reemplazado por un Cron en `apps/web/api/cron/daily-briefing/route.ts` que invoca al agente de forma asíncrona.
- Lógica de polling (si la hubiera) -> Reemplazada por webhooks inbound en `/api/webhooks/ghl`.
