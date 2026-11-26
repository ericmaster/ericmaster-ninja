---
layout: ../../layouts/MarkdownPostLayout.astro
title: "Los agentes estan muertos?"
published: true
tags:
  - AI Agents
  - Agent Skills
  - Arquitectura
  - PYMES
slug: los-agentes-estan-muertos
pubDate: 2026-11-26T10:10:00.000-05:00
lang: es
image:
  url: assets/images/los-agentes-estan-muertos.png
  alt: "Ilustración: cuatro robots pequeños en una línea de ensamble preparan un pedido, cada uno con su herramienta (cortar el cartón, armar la caja, colocar el producto y sellarla); al final, un robot grande junto a un archivero grande supervisa la línea y corre un diagnóstico con un escáner conectado a uno de los robots pequeños"
description: "Dicen que los agentes murieron y que basta un agente general con muchas skills. Para el trabajo operativo diario de muchas empresas no lo veo sostenible: requiere un modelo de IA costoso para mejorar la confianza en la elección correcta del skill y un overhead cuando la libreria de skills crece, y una PYME necesita controlar el gasto. Una arquitectura híbrida puede ser la solución óptima."
---

Recientemente vi unos videos con el hook de "Agents are Dead". Uno de ellos, de [Sharbel A.](https://www.youtube.com/watch?v=VxGIopUQVKo), atribuye la idea a ingenieros de Anthropic y al final lo resume así: "you don't need more agents anymore. You need one good agent and a shelf of skills" ([15:10](https://www.youtube.com/watch?v=VxGIopUQVKo&t=910s)).

La idea viene de la charla [Don't Build Agents, Build Skills Instead](https://www.youtube.com/watch?v=CEvIs9y1uog), de Barry Zhang y Mahesh Murag, de Anthropic. El argumento es que un LLM hoy en día es suficientemente capaz para decidir qué habilidad usar a través de agent skills, así que en lugar de construir un agente para cada caso basta con un agente general y "a library of hundreds or thousands of skills that it can decide to pull into context only at runtime" ([9:46](https://www.youtube.com/watch?v=CEvIs9y1uog&t=586s)).

Si bien esto es conveniente, y yo uso skills todos los días, no estoy de acuerdo con que sea un patrón sostenible para todo. Puede que funcione para operaciones complejas que requieran patrones de orquestación complejos o dinámicos, pero no para las operaciones del día a día, y menos en una PYME, donde controlar el costo de uso de IA es crítico. Para que funcione hay dos supuestos.

## 1. Se necesita un cerebro grande para elegir bien la skill

El cerebro grande es lo que se requiere para elegir bien la habilidad que resuelve el problema, o para compensar cuando elige mal. Y mientras más crece la librería, más difícil es elegir.

En un [estudio de octubre](https://arxiv.org/abs/2610.18522), los agentes cargaron el 73.6 % de las skills correctas cuando no había otras instaladas; con 1,000 skills irrelevantes en la librería, bajó a 27.4 %. Ahí mismo, Claude Opus 4.6 también dejó de cargar muchas skills, pero compensó y resolvió casi las mismas tareas (62.2 % frente a 64.9 %). Un modelo más pequeño tiende a fallar más al elegir la skill, como sugiere [otro estudio](https://arxiv.org/abs/2605.24050) con Haiku y Sonnet, y creo que cuando falla es más propenso a tomar una decisión equivocada en un contexto muy general.

Los mismos autores de la charla reconocen que todavía falta "better tooling" para que los agentes carguen las skills "at the right time and for the right task" ([10:56](https://www.youtube.com/watch?v=CEvIs9y1uog&t=656s)).

El modelo que compensa los errores es el caro, y ese no lo quiero pagar en cada ejecución.

## 2. El gasto de tokens se dispara

Ya [escribí antes](/posts/lo-caro-de-un-agente-es-la-atencion/) que lo caro de un agente es la atención. Pero en una operación que corre todos los días por API, los tokens también pesan en la factura.

Las grandes corporaciones tienen presupuestos grandes y se pueden dar el lujo de "gastar" tokens. Las SMEs/PYMES requieren un control de gasto más estricto. Y la diferencia es grande: según la [página de precios de Anthropic](https://docs.claude.com/en/docs/about-claude/pricing) (25 de noviembre de 2026), Claude Opus 5.5 cuesta 40 veces más por token que Claude Haiku 5.5, en prompts de hasta 100,000 tokens.

Encima, con un agente general pagas la librería en cada llamada. Según la [documentación de Anthropic](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview), el nombre y la descripción de cada skill ocupan unos 100 tokens que están siempre en el contexto: con 1,000 skills ya son unos 100,000 tokens. Y en mi experiencia usualmente no se lee una sola skill sino varias, cada una de menos de 5,000 tokens, y se tienen que volver a leer si el agente decide que la skill seleccionada no fue la correcta en un contexto más abierto.

## Mi propuesta: un método híbrido

Quizás el enfoque de un agente general con muchas skills es útil en escenarios de investigación y desarrollo, donde no hay un procedimiento definido. Construir agentes especializados sigue siendo relevante donde el flujo de operaciones es predeterminado.

Considero que el mejor acercamiento es un método híbrido, como una línea de ensamble: agentes especializados con una ruta fija, pocas herramientas y modelos pequeños y baratos para las operaciones repetitivas. Y la posibilidad de escalar, cuando algo sale de la norma, a un agente con acceso a un modelo frontera y una biblioteca de skills más grande.

La misma Anthropic, en [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents), pone como ejemplo de ruteo: "Routing easy/common questions to smaller, cost-efficient models like Claude Haiku 4.5 and hard/unusual questions to more capable models like Claude Sonnet 4.5 to optimize for best performance".

Lo estoy explorando en [agent-fabric](https://github.com/ericmaster/agent-fabric), con agentes especializados y un ruteador que recomienda la ruta según la dificultad de la tarea. Todavía no lo he medido, así que por ahora es una propuesta; cuando tenga mejores métricas haré un follow-up.

Si ya tienes agentes corriendo en tu operación: ¿qué decisiones le dejas al modelo en cada ejecución que podrías fijar desde el diseño?
