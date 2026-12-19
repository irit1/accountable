---
name: spec-writing
description: Create or refine software product specifications from stakeholder intent, starting with a human-readable overview and progressing to testable requirements, concrete technical and interface design, edge cases, and verification traceability. Use for MVP specifications, feature specifications, and reviews of specification completeness.
---

# Specification writing

Turn an agreed product intent into a specification that stakeholders can understand and another engineer can implement and verify with minimal product guesses. Start with a high-level, human-readable overview and increase the level of detail as the document progresses. Scale the detail to the scope, complexity and risks of the work. For a substantial product or MVP, use the structure and depth below.

## Establish the requirements

- Read the current product intent, success criteria, relevant existing specifications, stakeholder decisions, project constraints, repository instructions and technology guidance. Apply any available and applicable brand or interface design skill.
- Treat the latest approved product intent and stakeholder decisions as authoritative. Preserve existing behavior where the requested change leaves it in place. Resolve conflicting sources using their authority and recency, and flag material conflicts that still need a decision.
- Identify users, their workflows, the problem, scope, exclusions and constraints. Derive proposed requirements from that context. If a substantial product decision is missing, ask the stakeholder when the task calls for clarification, or record the question and a clearly labeled proposed default when drafting a spec for later review.
- Summarize stakeholder-facing concerns and settled decisions near the top in plain language. Give a practical consequence and a suggested resolution for each unresolved question. Put implementation-specific assumptions, technical risks and detailed rationale in the design section. Update the concern and every affected requirement, design and verification section when an answer is received.
- Maintain a glossary for terms with business or technical meaning that could otherwise be interpreted differently. Define important calculations, statuses and time semantics once and refer back to those definitions.

## Start with a human-readable overview

Open with a concise explanation of the product's purpose, the people it serves, their problem and the intended outcome. Describe the main workflows or product areas at the level a stakeholder needs to understand, followed by the MVP scope, constraints and what success looks like. Use everyday product language and summarize the most important decisions and open concerns.

Keep the opening easy to scan and useful as a standalone overview. Place formal definitions, numbered requirements, field-level rules, exact validation, data schemas, interface contracts and test evidence in the more detailed sections that follow. Make the transition from the overview to those sections clear, preserving traceability without repeating every detail in the introduction.

## Part 1 — Requirements

After the overview, organize full specifications in two main parts, Requirements and Design. Progress from observable product behavior and quality requirements to implementation detail and verification. Preserve the existing structure for a narrower change when it already provides equivalent detail.

### Make requirements individually verifiable

Assign stable, meaningful IDs to requirements by product area, such as `NAV-01`, `FORM-01`, `DATA-01` and `QUAL-01`. Give each requirement one observable obligation or a closely related group. Use tables for state transitions, permissions, field definitions, defaults or other cases where comparison matters.

For each applicable workflow and operation, establish:

- The actor, starting state and trigger, and the paths through the normal workflow.
- Input fields and types, required and optional values, defaults, validation rules and allowable boundaries. Cover the behavior of blank values and existing records.
- Valid state transitions, generated side effects, related data, and what derived views or totals change. Identify where changes are persisted and when the UI reflects them.
- Cancellation, invalid or missing data, failed saves, repeat actions and conflicting updates when relevant. Specify what users see and the resulting state.
- Record retention and data lifecycle. Define deletion, restoration, reassignment, history, and the effect on linked records and reporting when these are in scope.

Replace vague adjectives with observable behavior. For example, a requirement about sorting should say which fields are sortable, what the default order is, how direction changes, and how nulls or ties are handled. For a form, specify whether fields are reset, preserved or prefilled after an interaction.

### Cover the interface and quality requirements

For applications with a UI, cover navigation and addresses, page and component responsibilities, visible fields, search and filter semantics, action placement, form interactions, loading and empty states, error feedback, keyboard access and supported viewport or device sizes. Include relevant accessibility and reduced-motion behavior.

Specify applicable nonfunctional requirements for reliability, persistence, data scale, response time, supported platforms, connectivity and security. Define how a measurable target will be tested, including representative workload and conditions. Base targets on the intent or the project's needs. Label proposed budgets and unverified support explicitly and avoid inventing measured results.

## Part 2 — Design

Make concrete decisions that support the requirements and explain the rationale when the trade-off matters. Preserve the existing stack and conventions unless a change is part of the task. Select the applicable areas below.

### Architecture and technology

- Draw the component and data-flow boundaries in prose or a small diagram. Show how the normal product entry points reach the business logic and data stores.
- Describe the major modules or directory structure, their responsibilities, the proposed libraries and the reason for non-obvious choices. Reuse project components where practical. Verify version-specific claims and compatibility against authoritative sources when needed, and record any open dependency risks.
- Identify where shared business rules live and how different entry points use them consistently. Define critical transaction boundaries, repeat behavior, failure recovery and concurrency expectations where applicable.

### Data and system interfaces

- Give each relevant entity its fields, data types, required or optional status, defaults, unique identifiers, relationships and constraints. Specify representation choices for dates, timestamps, money, units, enums and calculated values where these affect correctness.
- Describe schema initialization, migrations, preservation of existing data, deletion and retention, indexes needed by important queries and the data lifecycle. Explain validation and the source of truth for computed fields.
- Document each important interface. For HTTP APIs, include method, path, purpose, path and query parameters, request fields, response contents, status codes and error format. For other interfaces, use their equivalent message or function contracts. Include examples for complex requests and outcomes.
- Describe client data fetching, cache and invalidation behavior, loading and errors, and the update and rollback rules for optimistic actions. Specify ordering and how persisted and displayed state stay consistent.

### Interface and visual design

When a UI is in scope, give enough detail to build a consistent experience, including the following where relevant.

- Screen hierarchy and layouts, navigation, content order, alignment and scrolling. Provide compact wireframes for key screens or interaction-heavy flows.
- Component states and interaction details, including focus, hover, selection, submission, success, failure and empty states.
- Concrete design tokens for colors and their roles, typography sizes, weights and line heights, spacing, radii, surfaces, borders, motion and supported layout sizes. Follow project brand guidelines and verify accessible color contrast when specifying exact values.
- Chart and visualization details such as encoding, axes, units, scales, labels, legends, tooltips, handling of zero or missing values and how the chart changes with the underlying data.
- Examples of key labels, validation errors, confirmation messages and empty-state copy. Specify the presentation of dates, times, numbers, currencies and identifiers where applicable.

If the project has a mockup selection step, state which requirements every option must fulfill and which visual choices remain open. After selection, reference the approved design and reconcile the specification with it.

### Data fixtures, operations and security

- For sample or test data, specify realistic record counts or ranges and distributions, representative relationships, boundary cases and time-relative dates where applicable. Explain how initialization and reset work.
- Describe setup and launch, prerequisites, configuration, local or hosted services, persistence locations, upgrades, supported environments, shutdown and recovery from common failures. Specify offline behavior if required.
- Identify actual trust boundaries and data access or permission rules, including authentication and authorization where applicable, input validation, exposure of sensitive data, storage and transport protections. Tailor safeguards to the product's deployment and threat model.

## Verification and coverage

Translate success criteria and requirement IDs into concrete evidence. Use a coverage matrix linking each acceptance criterion and relevant requirement IDs to test scenarios, the appropriate test layer, and intended test files or manual checks when useful.

- Specify unit tests for business rules, calculations, state transitions and boundary conditions.
- Specify integration tests for persistence, contracts, ordering, transactions, error paths and migrations when applicable.
- Specify end-to-end flows using the actual application entry points, including representative inputs, interactions and expected persisted and visible results. Describe independent test data and isolation from real data.
- Specify how to check relevant performance, reliability, accessibility, security and visual criteria. For a UI, include real-user workflows, screen inspection at the supported sizes and comparison with approved mockups when applicable.

Finish by checking that the opening explains the product and its key decisions to a nontechnical reader, every intended workflow and success criterion has requirements and evidence, every requirement has a feasible design or a recorded open question, and the requirements and design agree. Ensure decisions remain traceable, terminology and defaults are consistent, and the spec gives an engineer enough detail to implement and a reviewer enough detail to judge the result. Keep the work focused on the requested specification deliverable.
