name: Skill Proposal
about: Propuesta para una nueva capacidad del agente (Skill GHL).
title: "[SKILL] "
labels: skill-gap, enhancement
assignees: ''

---

**Nombre sugerido**
`ej: create_calendar_event`

**Endpoint GHL relacionado**
`POST /calendars/events`

**Caso de uso**
¿Por qué el agente necesita esta capacidad? (Refiere a un fallo real en el chat si es posible).

**Input sugerido (JSON)**
```json
{
  "calendarId": "string",
  "startTime": "ISO string"
}
```

**Scopes necesarios**
`calendars.write`
