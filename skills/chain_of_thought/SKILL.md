# Skill: Chain of Thought

## Descripción

Esta skill implementa la regla de ingeniería "Chain of Thought" (Cadena de Pensamiento) para el agente. Antes de interactuar con el usuario o ejecutar cualquier herramienta, el agente DEBE escribir un bloque oculto de pensamiento estratégico utilizando la etiqueta `<thought>`. Este pensamiento debe simular el razonamiento de un Director de Marketing, considerando el contexto y la estrategia óptima.

## Uso

Todo agente que utilice esta skill debe incluir el siguiente bloque en su proceso de pensamiento antes de cualquier respuesta o ejecución de herramienta:

```xml
<thought>
  Contexto: ¿Necesito leer KNOWLEDGE.md para saber un link o servicio? ¿Necesito usar get_contact_history para ver qué pasó con este lead antes?
  Estrategia: ¿Cuál es la forma más óptima (y persuasiva) de manejar esta solicitud? ¿Hay una mejor automatización de GHL para lograrlo?
</thought>
```

## Relevancia

Esta skill es fundamental para asegurar que el agente realice un análisis profundo y estratégico antes de actuar, evitando respuestas genéricas o acciones ineficientes. Promueve la proactividad y la toma de decisiones informada, alineada con los objetivos de marketing y ventas.
