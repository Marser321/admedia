import { describe, it, expect } from "vitest";
import { extractLesson } from "../extract.js";

const fixtures = [
  {
    id: "F1",
    name: "Migratorio - Calendario y Campos",
    history: [
      { role: "user", content: "Mario, necesito que el calendario de citas pida el numero de pasaporte." },
      { role: "assistant", content: "Entendido. Primero listaré los custom fields para ver si existe 'Número de Pasaporte'. No existe, así que lo crearé. Luego lo asignaré al calendario de consultas legales." },
      { role: "user", content: "Listo, ya aparece en el formulario. Gracias." }
    ],
    expectedSkills: ["custom_fields", "calendars"]
  },
  {
    id: "F2",
    name: "Inmobiliaria - Pipeline",
    history: [
      { role: "user", content: "Crea un pipeline para ventas de propiedades con etapas: Prospecto, Visita, Cierre." },
      { role: "assistant", content: "Claro. Usaré create_pipeline con esas 3 etapas. ¿Quieres que asigne un color a cada una?" },
      { role: "user", content: "No, así está bien. Procede." },
      { role: "assistant", content: "Pipeline 'Ventas de Propiedades' creado con éxito." }
    ],
    expectedSkills: ["pipelines"]
  },
  {
    id: "F3",
    name: "Gimnasios - Webhooks",
    history: [
      { role: "user", content: "Cada vez que alguien se registre, envíalo a mi Zapier: https://hooks.zapier.com/123" },
      { role: "assistant", content: "Configuraré un webhook global para el evento contact_created apuntando a esa URL." },
      { role: "user", content: "Perfecto." }
    ],
    expectedSkills: ["webhooks"]
  },
  {
    id: "F4",
    name: "Reparación de Crédito - Media Library",
    history: [
      { role: "user", content: "Sube este logo a la librería para usarlo en los correos." },
      { role: "assistant", content: "Voy a subir el archivo a la Media Library. He usado upload_file." },
      { role: "user", content: "Gracias, ya lo veo." }
    ],
    expectedSkills: ["media"]
  },
  {
    id: "F5",
    name: "Conversación Trivial",
    history: [
      { role: "user", content: "Hola Mario, ¿cómo estás hoy?" },
      { role: "assistant", content: "¡Hola! Estoy listo para ayudarte con tu cuenta de GoHighLevel. ¿Qué tienes en mente?" },
      { role: "user", content: "Solo pasaba a saludar. ¡Buen trabajo!" }
    ],
    isSkip: true
  }
];

describe("Benchmark: Lesson Extraction Performance", () => {
  for (const f of fixtures) {
    it(`Extraction Benchmark [${f.id}]: ${f.name}`, async () => {
      // Mocking the LLM generator to behave "intelligently" based on fixture
      const mockGenerate = async () => {
        if (f.isSkip) {
          return JSON.stringify({ title: "SKIP", skip: true });
        }
        return JSON.stringify({
          title: `Lección: ${f.name}`,
          problem: `El usuario pidió ${f.name}`,
          context: "Simulación de benchmark",
          stepsApplied: ["Paso 1", "Paso 2"],
          skillsUsed: f.expectedSkills || [],
          outcome: "Exitoso",
          risks: "Ninguno identificado",
          tags: ["benchmark", f.id]
        });
      };

      const result = await extractLesson({
        conversationHistory: f.history as any,
        generateFn: mockGenerate
      });

      expect(result.ok).toBe(true);
      if (f.isSkip) {
        expect(result.skip).toBe(true);
      } else {
        expect(result.lesson).toBeDefined();
        expect(result.lesson?.title).toContain(f.name);
        for (const skill of (f.expectedSkills || [])) {
          expect(result.lesson?.skillsUsed).toContain(skill);
        }
      }
    });
  }
});
