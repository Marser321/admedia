/**
 * Barrel de skills formales.
 * Reúne todas las skills GHL + snapshots para registro en SkillsRegistry.
 */

import { skills as customFieldsSkills } from "./ghl/custom_fields.js";
import { skills as calendarsSkills } from "./ghl/calendars.js";
import { skills as pipelinesSkills } from "./ghl/pipelines.js";
import { skills as tagsSkills } from "./ghl/tags.js";
import { skills as formsSkills } from "./ghl/forms.js";
import { skills as workflowsSkills } from "./ghl/workflows.js";
import { skills as knowledgeBasesSkills } from "./ghl/knowledge_bases.js";
import { skills as snapshotSkills } from "./snapshots/deploy.js";
import { skills as snapshotImportSkills } from "./snapshots/import.js";
import { skills as snapshotCompareSkills } from "./snapshots/compare.js";
import { skills as contactsSkills } from "./ghl/contacts.js";
import { skills as messagingSkills } from "./ghl/messaging.js";
import { skills as tasksSkills } from "./ghl/tasks.js";

import { skills as usersSkills } from "./ghl/users.js";
import { skills as notesSkills } from "./ghl/notes.js";
import { skills as reviewsSkills } from "./ghl/reviews.js";
import { skills as invoicesSkills } from "./ghl/invoices.js";
import { skills as productsSkills } from "./ghl/products.js";
import { skills as socialSkills } from "./ghl/social.js";
import { skills as funnelsSkills } from "./ghl/funnels.js";
import { skills as campaignsSkills } from "./ghl/campaigns.js";
import { skills as webhooksSkills } from "./ghl/webhooks.js";
import { skills as businessContextSkills } from "./ghl/business_context.js";
import { skills as coursesSkills } from "./ghl/courses.js";
import { skills as mediaSkills } from "./ghl/media.js";
import { skills as locationSkills } from "./ghl/location.js";
import { skills as visualTutorialSkills } from "./internal/visual_tutorial.js";
import { skills as alertSkills } from "./internal/alert.js";
import { skills as planArchitectureSkills } from "./internal/plan_architecture.js";
import { skills as tutorialSkills } from "./internal/tutorial.js";
import { skills as routerSkills } from "./orchestration/router.js";
import { skills as proposeNewSkillSkills } from "./internal/propose_new_skill.js";
import type { Skill } from "./types.js";

/** Todas las skills formales. Registrar ANTES del legacy bridge. */
export const allFormalSkills: Skill<any, any>[] = [
  ...contactsSkills,
  ...messagingSkills,
  ...tasksSkills,
  ...usersSkills,
  ...notesSkills,
  ...reviewsSkills,
  ...invoicesSkills,
  ...productsSkills,
  ...socialSkills,
  ...funnelsSkills,
  ...campaignsSkills,
  ...alertSkills,
  ...planArchitectureSkills,
  ...tutorialSkills,
  ...customFieldsSkills,
  ...calendarsSkills,
  ...pipelinesSkills,
  ...tagsSkills,
  ...formsSkills,
  ...workflowsSkills,
  ...knowledgeBasesSkills,
  ...snapshotSkills,
  ...snapshotImportSkills,
  ...snapshotCompareSkills,
  ...webhooksSkills,
  ...businessContextSkills,
  ...coursesSkills,
  ...mediaSkills,
  ...locationSkills,
  ...visualTutorialSkills,
  ...routerSkills,
  ...proposeNewSkillSkills,
];
