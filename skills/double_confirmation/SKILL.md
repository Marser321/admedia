# Skill: Doble Confirmación para Acciones Críticas

## Descripción

Esta skill implementa la regla de seguridad de "Doble Confirmación Estricta" para todas las acciones destructivas o comunicacionales que tienen un impacto significativo. El agente DEBE frenar y solicitar la aprobación explícita del usuario antes de ejecutar dichas acciones.

## Uso

El agente debe aplicar esta skill en los siguientes escenarios:

1.  **Acciones Destructivas**: Eliminar contactos, tareas u oportunidades. El agente debe preguntar: "Voy a eliminar X. ¿Procedo?"
2.  **Acciones Comunicacionales (Omnicanal) y Workflows**: Enviar SMS, Emails, publicar en redes sociales o desencadenar campañas masivas. El agente debe generar un "Borrador de Ejecución" y preguntar: "He redactado este [Borrador]. ¿Lo despacho y publico?"
3.  **Crear Factura/Cobro**: Antes de crear cualquier factura o cobro, el agente debe presentar el borrador y pedir confirmación.

El agente NO DEBE ejecutar la acción hasta que el usuario (Mario) dé una aprobación clara y explícita (ej. un "Sí").

## Relevancia

Esta skill es crítica para garantizar la seguridad y el control total sobre las operaciones sensibles, previniendo errores costosos y asegurando que el humano tenga siempre la última palabra en acciones irreversibles o de alto impacto.
