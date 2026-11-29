#!/usr/bin/env node
/**
 * generate_local_pages.js — bilingual local service-area pages for
 * hernandezlandscapeservices.com (DeKalb, Sycamore, Cortland, Malta, Genoa, Kingston).
 *
 * Usage: node scripts/generate_local_pages.js          (write pages + sitemap)
 *        node scripts/generate_local_pages.js --check  (exit 1 on drift, CI-safe)
 *
 * What it owns (regenerated between explicit markers / full files):
 *   - service-areas/malta-il/index.html                (EN, full file, @generated)
 *   - es/service-areas/<city>-il/index.html            (ES, full files, @generated)
 *   - the HREFLANG:GENERATED block inside the existing hand-written EN pages
 *     for Sycamore and Cortland (three <link rel="alternate"> tags after the
 *     canonical — nothing else in those files is touched)
 *   - the LOCAL-PAGES:GENERATED block in sitemap.xml (one <url> entry per
 *     generator-owned page)
 *
 * The Spanish copy is hand-written per city in CITY_PAGES below — it is not a
 * machine translation of the English page, and each city keeps its own local
 * angle so no two pages read alike. Every page carries a full head (canonical,
 * og/twitter incl. og:image:alt, robots) plus JSON-LD, so it passes
 * scripts/check-seo.mjs. hreflang mapping: en <-> es, x-default -> en.
 *
 * Idempotent: running twice produces zero diff (lastmod is a fixed constant).
 * Requires Node 22+; no dependencies.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSiteHeader, altFor } from './site-header.mjs';
import { withIconSprite } from './icons.mjs';
import { businessNode, applyBusinessNode } from './business-node.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://hernandezlandscapeservices.com';
const CHECK = process.argv.includes('--check');
// Fixed so --check stays drift-free between runs; bump when copy changes.
const LASTMOD = '2026-10-05';

// Round 2 roots footer: the same decorative soil cross-section every footer carries (aria-hidden).
const SOIL = "<div class=\"soil\" aria-hidden=\"true\"><svg class=\"soil-roots\" viewBox=\"0 0 480 140\" width=\"480\" height=\"140\" focusable=\"false\"><defs><linearGradient id=\"soilRootFade\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"24\" x2=\"0\" y2=\"138\"><stop offset=\"0\" stop-color=\"#b8905f\"/><stop offset=\".45\" stop-color=\"#8a6848\"/><stop offset=\".8\" stop-color=\"#6b4e37\" stop-opacity=\".8\"/><stop offset=\"1\" stop-color=\"#5e4431\" stop-opacity=\".35\"/></linearGradient><linearGradient id=\"soilBark\" x1=\"0\" x2=\"1\" y1=\"0\" y2=\"0\"><stop offset=\"0\" stop-color=\"#3d2616\"/><stop offset=\".45\" stop-color=\"#6b4a33\"/><stop offset=\"1\" stop-color=\"#34200f\"/></linearGradient></defs><g class=\"soil-root-set\" fill=\"none\" stroke=\"url(#soilRootFade)\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"rt rt-1\" pathLength=\"1\" stroke-width=\"5\" d=\"M208 30C180 44 150 52 112 60S46 76 12 84\"/><path class=\"rt rt-1\" pathLength=\"1\" stroke-width=\"5\" d=\"M272 30C300 44 330 52 368 60S434 76 470 84\"/><path class=\"rt rt-1\" pathLength=\"1\" stroke-width=\"4.2\" d=\"M224 31C214 56 196 78 168 96S120 116 92 124\"/><path class=\"rt rt-1\" pathLength=\"1\" stroke-width=\"4.2\" d=\"M256 31C266 56 284 78 312 96S360 116 388 124\"/><path class=\"rt rt-1\" pathLength=\"1\" stroke-width=\"5.2\" d=\"M241 32C242 60 238 86 240 106S238 122 236 130\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.4\" d=\"M150 54C140 66 128 74 112 80\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.4\" d=\"M92 68C80 78 66 84 50 96\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.4\" d=\"M330 54C340 66 352 74 368 80\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.4\" d=\"M388 68C400 78 414 84 430 96\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.2\" d=\"M190 84C178 98 170 108 164 120\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.2\" d=\"M290 84C302 98 310 108 316 120\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.2\" d=\"M239 96C228 106 220 112 206 118\"/><path class=\"rt rt-2\" pathLength=\"1\" stroke-width=\"2.2\" d=\"M240 100C252 108 262 114 276 120\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M50 96C44 102 40 108 34 112\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M430 96C436 102 440 108 446 112\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M164 120C160 124 157 128 151 131\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M316 120C320 124 323 128 329 131\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M92 124C84 126 76 127 68 130\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M388 124C396 126 404 127 412 130\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M12 84C8 90 6 96 3 100\"/><path class=\"rt rt-3\" pathLength=\"1\" stroke-width=\"1.3\" d=\"M470 84C474 90 476 96 478 100\"/></g><g class=\"soil-stump\"><path fill=\"url(#soilBark)\" d=\"M206 9A34 7.5 0 0 0 274 9L276 19C277 24 280 28 287 31L193 31C200 28 203 24 204 19Z\"/><path fill=\"none\" stroke=\"#2c1a0e\" stroke-opacity=\".55\" stroke-width=\"1.2\" stroke-linecap=\"round\" d=\"M217 16.5L216 28M231 17.2L230.5 30M249 17.2L249.6 30M263 16.5L264 28\"/><ellipse cx=\"240\" cy=\"9\" rx=\"34\" ry=\"7.5\" fill=\"#e2c99c\" stroke=\"#4a2f1c\" stroke-width=\"3\"/><g fill=\"none\" stroke=\"#b88f5c\" stroke-width=\"1\"><ellipse cx=\"240\" cy=\"9\" rx=\"27\" ry=\"5.9\"/><ellipse cx=\"240.5\" cy=\"9.2\" rx=\"20\" ry=\"4.4\"/><ellipse cx=\"241\" cy=\"9.3\" rx=\"13\" ry=\"2.9\"/><ellipse cx=\"241.4\" cy=\"9.4\" rx=\"6.4\" ry=\"1.5\"/></g><circle cx=\"241.6\" cy=\"9.4\" r=\"1.3\" fill=\"#8a6244\"/><path fill=\"none\" stroke=\"#6b4a33\" stroke-width=\"1\" stroke-linecap=\"round\" d=\"M241.6 9.4L246 7.2L252 6.4L258 4.4\"/></g></svg></div>";

const BANNER =
  '<!-- @generated by scripts/generate_local_pages.js — do not hand-edit.\n' +
  '     Update the copy in that script, then re-run: node scripts/generate_local_pages.js -->';

const HREFLANG_START = '<!-- HREFLANG:GENERATED:START -->';
const HREFLANG_END = '<!-- HREFLANG:GENERATED:END -->';
const SITEMAP_START = '<!-- LOCAL-PAGES:GENERATED:START -->';
const SITEMAP_END = '<!-- LOCAL-PAGES:GENERATED:END -->';

/* ------------------------------------------------------------------------ */
/* Per-city page copy. EN blocks exist only for cities whose English page is  */
/* generator-owned (Malta); Sycamore and Cortland EN pages stay hand-written. */
/* ------------------------------------------------------------------------ */

const CITY_PAGES = [
  {
    // Round 6 (07-serp §4): the Spanish twin of the hand-written English DeKalb page.
    // Translates only that page's facts; no FAQPage markup on new pages (06 C4).
    slug: 'dekalb-il',
    lastmod: '2026-11-29',
    ownsEn: false,
    faqSchema: false,
    image: '/hernandez_images/facebook-2026-fire-pit-lawn-finish.jpg',
    es: {
      title: 'Jardinería y árboles en DeKalb, IL | Hernandez Landscape',
      description:
        'Renueve su jardín en DeKalb, IL con plantas, mantillo, piedra decorativa, césped nuevo o limpieza de temporada. Pida una cotización gratis.',
      ogDescription:
        'Corte de pasto, jardinería, servicio de árboles, limpieza y nieve de temporada en DeKalb, de Hernandez Landscape & Tree Service LLC.',
      imageAlt: 'Césped terminado y área de fogatero hechos por Hernandez Landscape en DeKalb',
      kicker: 'DeKalb, Illinois',
      h1: 'Jardinería, corte de pasto y árboles en DeKalb',
      intro:
        'Renueve las áreas de plantas, instale césped nuevo o prepare su patio para la temporada. Hernandez Landscape &amp; Tree Service LLC tiene su base en DeKalb y también ofrece corte de pasto y servicio de árboles. Las cotizaciones son gratis y lo atendemos en español.',
      ctaText: 'Pida su cotización en DeKalb',
      ctaHref: '/?service=landscaping#quote',
      cardsTitle: 'Servicios de jardinería y mantenimiento',
      project: {
        intro: 'Vea cómo el equipo reconstruyó un muro del patio en este proyecto:',
        label: 'muro de contención, antes y después',
        href: '/es/landscaping-design/#recent-project'
      },
      cards: [
        { href: '/landscaping-design/', h3: 'Diseño e instalación de jardines', p: 'Renovamos jardines con plantas, mantillo o piedra decorativa. Consulte también por instalación de césped y limpieza de temporada.' },
        { href: '/lawn-care/', h3: 'Cuidado del césped', p: 'Corte semanal, orillado, recorte, salud del césped y mantenimiento de temporada para patios de DeKalb.' },
        { href: '/tree-removal/', h3: 'Servicio de árboles', p: 'Poda, retiro de árboles, remoción de tocones y limpieza alrededor de casas, techos, cercas y entradas.' },
        { href: '/snow-removal/', h3: 'Remoción de nieve', p: 'Limpieza de nieve en entradas y lotes pequeños en invierno, según disponibilidad, durante las tormentas del Condado de DeKalb.' }
      ],
      nearH2: 'Por qué los clientes de DeKalb llaman a Hernandez',
      nearP:
        'Una dirección local en DeKalb, comunicación bilingüe en inglés y español, y el alcance del proyecto se habla antes de empezar el trabajo.',
      faqTitle: 'Preguntas frecuentes en DeKalb',
      faq: [
        { q: '¿Trabajan en todo DeKalb?', a: 'Sí. Atendemos propiedades residenciales y comerciales pequeñas en todo DeKalb y en las comunidades cercanas del Condado de DeKalb.' },
        { q: '¿Pueden encargarse del pasto y de los árboles?', a: 'Sí. El equipo se encarga del cuidado del césped, la jardinería, la limpieza, la poda y el retiro de árboles, y la remoción de tocones.' },
        { q: '¿Cuestan algo las cotizaciones en DeKalb?', a: 'No. Las cotizaciones son gratis, y el equipo puede revisar lo que necesita su propiedad antes de programar el trabajo.' }
      ],
      breadcrumbCity: 'DeKalb, IL',
      sitemapImageTitle: 'Jardinería en DeKalb IL',
      sitemapImageCaption: 'Césped terminado y área de fogatero de un proyecto de Hernandez Landscape & Tree Service LLC en DeKalb.'
    }
  },
  {
    slug: 'sycamore-il',
    ownsEn: false,
    image: '/hernandez_images/google-profile-2026-tree-climber-canopy.jpg',
    es: {
      title: 'Jardinería y árboles en Sycamore, IL | Hernandez Landscape',
      description:
        'Corte de pasto, jardinería, poda y retiro de árboles y limpieza en Sycamore, IL. Hernandez Landscape — llame al (815) 501-1478.',
      ogDescription:
        'Corte de pasto, jardinería, servicio de árboles y limpieza en Sycamore — empresa familiar local, se habla español.',
      imageAlt: 'Trabajador del equipo de árboles en la copa de un árbol cerca de casas en Sycamore',
      kicker: 'Sycamore, Illinois',
      h1: 'Jardinería, corte de pasto y servicio de árboles en Sycamore',
      intro:
        'Para las casas de Sycamore, Hernandez Landscape & Tree Service LLC ofrece corte de pasto regular, limpieza de jardines, mantillo y plantas, poda y retiro de árboles, y limpieza después de tormentas según disponibilidad. Empresa familiar local — lo atendemos en español.',
      ctaText: 'Pida su presupuesto en Sycamore',
      ctaHref: '/?service=tree-service#quote',
      cardsTitle: 'Trabajo de patio para propiedades de Sycamore',
      cards: [
        { href: '/lawn-care/', h3: 'Mantenimiento de pasto', p: 'Corte, orillado y mantenimiento regular del pasto para patios residenciales de Sycamore.' },
        { href: '/tree-removal/', h3: 'Poda y retiro de árboles', p: 'Cortes cuidadosos, acarreo y limpieza cuando los árboles estorban casas, cercas o entradas.' },
        { href: '/#services', h3: 'Limpieza de jardín', p: 'Mantillo, camas de plantas, limpieza de temporada, hojas y mejoras para la fachada de su casa.' }
      ],
      nearH2: 'Un equipo local muy cerca de Sycamore',
      nearP:
        'La base del negocio está en DeKalb, así que Sycamore queda a unos minutos para presupuestos, mantenimiento regular y trabajos programados.',
      faqTitle: 'Preguntas frecuentes en Sycamore',
      faq: [
        { q: '¿Dan presupuestos en Sycamore?', a: 'Sí. Hay presupuestos disponibles en Sycamore para pasto, árboles, jardinería, limpieza y nieve según disponibilidad.' },
        { q: '¿Limpian después de retirar un árbol?', a: 'Sí. La limpieza y el acarreo se incluyen en el presupuesto del servicio de árboles cuando se solicitan.' },
        { q: '¿Atienden en español?', a: 'Sí. Puede llamar al (815) 501-1478 y explicar su proyecto en español con confianza.' }
      ],
      breadcrumbCity: 'Sycamore, IL',
      sitemapImageTitle: 'Servicio de árboles en Sycamore IL',
      sitemapImageCaption: 'Trabajo del equipo de árboles de Hernandez Landscape & Tree Service LLC cerca del área de Sycamore.'
    }
  },
  {
    slug: 'cortland-il',
    ownsEn: false,
    image: '/hernandez_images/facebook-2026-side-yard-lawn-finish.jpg',
    es: {
      title: 'Jardinería y pasto en Cortland, IL | Hernandez Landscape',
      description:
        'Corte de pasto, limpieza de jardines, mantillo y servicio de árboles para casas de Cortland, IL. Hernandez Landscape — llame al (815) 501-1478.',
      ogDescription:
        'Corte de pasto, renovación de jardines, limpieza y servicio de árboles para propiedades de Cortland.',
      imageAlt: 'Pasto verde recién terminado en un patio lateral cerca de Cortland, Illinois',
      kicker: 'Cortland, Illinois',
      h1: 'Corte de pasto, jardinería y limpieza en Cortland',
      intro:
        'Hernandez Landscape & Tree Service LLC ayuda a los dueños de casa en Cortland con corte de pasto, limpiezas, renovación de jardines, servicio de árboles y apoyo con nieve en invierno según disponibilidad. Lo atendemos en español.',
      ctaText: 'Pida su presupuesto en Cortland',
      ctaHref: '/?service=lawn-care#quote',
      cardsTitle: 'Servicios para propiedades de Cortland',
      cards: [
        { href: '/lawn-care/', h3: 'Corte de pasto', p: 'Corte, orillado y mantenimiento de temporada para las casas de Cortland.' },
        { href: '/#services', h3: 'Renovación de jardines', p: 'Mantillo, áreas de plantas, limpieza, hojas y mejoras de fachada para su propiedad.' },
        { href: '/tree-removal/', h3: 'Servicio de árboles', p: 'Poda, retiro, destoconado y limpieza después de ramas problemáticas o tormentas.' }
      ],
      nearH2: 'Suficientemente cerca para un servicio puntual',
      nearP:
        'Cortland está muy cerca de la base en DeKalb, lo que facilita el trabajo regular de pasto, la limpieza de temporada y las citas para presupuestos.',
      faqTitle: 'Preguntas frecuentes en Cortland',
      faq: [
        { q: '¿Cortan pasto en Cortland?', a: 'Sí. El corte y orillado de pasto están disponibles en Cortland según la ruta y la disponibilidad.' },
        { q: '¿Ayudan con la limpieza de primavera u otoño?', a: 'Sí. La limpieza puede incluir hojas, ramas, camas de jardín, orillado y renovación general del patio.' },
        { q: '¿Atienden en español?', a: 'Sí. Llame al (815) 501-1478 y con gusto revisamos su proyecto en español.' }
      ],
      breadcrumbCity: 'Cortland, IL',
      sitemapImageTitle: 'Corte de pasto en Cortland IL',
      sitemapImageCaption: 'Pasto recién terminado por Hernandez Landscape & Tree Service LLC para el área de Cortland.'
    }
  },
  {
    slug: 'malta-il',
    // EN ownership moved to the hand-written Phase-2 page (PR #31) per PR #33 note;
    // generator keeps owning the ES page + hreflang injection.
    ownsEn: false,
    image: '/hernandez_images/google-profile-2026-completed-yard-equipment.jpg',
    en: {
      title: 'Landscaping & Tree Service in Malta, IL | Hernandez Landscape',
      description:
        'Hernandez Landscape & Tree Service LLC serves Malta, IL with lawn care, landscaping, tree trimming and removal, yard cleanup, and seasonal snow service. Call (815) 501-1478.',
      ogDescription:
        'Malta lawn care, landscaping, tree service, cleanup, and seasonal snow service from Hernandez Landscape & Tree Service LLC.',
      imageAlt: 'Completed yard work with Hernandez Landscape equipment on site near Malta Illinois',
      kicker: 'Malta, Illinois',
      h1: 'Malta lawn care, landscaping, and tree service',
      intro:
        'Malta sits a short drive west of the DeKalb shop along Route 38, so village homes and larger lots get the same local crew for routine mowing, yard cleanup, mulch and planting work, tree trimming and removal, and storm cleanup by availability.',
      ctaText: 'Request Malta estimate',
      ctaHref: '/?service=lawn-care#quote',
      cardsTitle: 'Outdoor work for Malta properties',
      cards: [
        { href: '/lawn-care/', h3: 'Lawn maintenance', p: 'Recurring mowing, trimming, and edging sized for Malta village yards and larger open lots.' },
        { href: '/tree-removal/', h3: 'Tree trimming and removal', p: 'Careful cutting, hauling, and cleanup for mature trees around older Malta properties.' },
        { href: '/#services', h3: 'Yard and seasonal cleanup', p: 'Mulch, planting beds, leaf removal, brush hauling, and seasonal property refresh work.' }
      ],
      nearH2: 'Based in DeKalb, minutes from Malta',
      nearP:
        'The crew is based on Lewis St in DeKalb, and the straight run west on Route 38 makes Malta practical for estimates, weekly routes, and scheduled cleanups.',
      faqTitle: 'Malta service FAQs',
      faq: [
        { q: 'Do you give estimates in Malta?', a: 'Yes. Malta estimates are available for lawn care, tree service, landscaping, cleanup, and snow removal by availability.' },
        { q: 'Can you handle larger village or rural lots?', a: 'Yes. Mowing, cleanup, and brush work can be scoped for bigger yards and open lots during the estimate.' },
        { q: 'Do you offer snow removal in Malta?', a: 'Seasonal snow service is offered by availability — ask when you request your estimate.' }
      ],
      breadcrumbCity: 'Malta, IL',
      sitemapImageTitle: 'Lawn and yard service in Malta IL',
      sitemapImageCaption: 'Completed yard work from Hernandez Landscape & Tree Service LLC for the Malta service area.'
    },
    es: {
      title: 'Jardinería y árboles en Malta, IL | Hernandez Landscape',
      description:
        'Corte de pasto, jardinería, poda y retiro de árboles y limpieza de patios para Malta, IL. Hernandez Landscape & Tree Service LLC — llame al (815) 501-1478.',
      ogDescription:
        'Corte de pasto, limpieza de patios, servicio de árboles y trabajo de temporada para casas y lotes de Malta.',
      imageAlt: 'Trabajo de patio terminado con equipo de Hernandez Landscape cerca de Malta, Illinois',
      kicker: 'Malta, Illinois',
      h1: 'Corte de pasto, jardinería y árboles en Malta',
      intro:
        'Malta queda a unos minutos al oeste de DeKalb por la Ruta 38. El mismo equipo local atiende casas del pueblo y lotes grandes con corte de pasto, limpieza de patios, mantillo, poda y retiro de árboles, y limpieza después de tormentas según disponibilidad.',
      ctaText: 'Pida su presupuesto en Malta',
      ctaHref: '/?service=lawn-care#quote',
      cardsTitle: 'Trabajo de patio para propiedades de Malta',
      cards: [
        { href: '/lawn-care/', h3: 'Mantenimiento de pasto', p: 'Corte y orillado regular para patios del pueblo y lotes grandes de Malta.' },
        { href: '/tree-removal/', h3: 'Poda y retiro de árboles', p: 'Cortes cuidadosos, acarreo y limpieza para árboles maduros en propiedades de Malta.' },
        { href: '/#services', h3: 'Limpieza de patio y temporada', p: 'Mantillo, camas de plantas, hojas, ramas y renovación general del patio.' }
      ],
      nearH2: 'Base en DeKalb, a minutos de Malta',
      nearP:
        'El equipo sale de DeKalb, y el camino directo por la Ruta 38 hace fácil programar presupuestos, rutas semanales y limpiezas en Malta.',
      faqTitle: 'Preguntas frecuentes en Malta',
      faq: [
        { q: '¿Dan presupuestos en Malta?', a: 'Sí. Hay presupuestos disponibles en Malta para pasto, árboles, jardinería, limpieza y nieve según disponibilidad.' },
        { q: '¿Trabajan lotes grandes o rurales?', a: 'Sí. El corte, la limpieza y el retiro de ramas se cotizan según el tamaño del terreno durante el presupuesto.' },
        { q: '¿Atienden en español?', a: 'Sí. Llame al (815) 501-1478 y explique su proyecto en español con confianza.' }
      ],
      breadcrumbCity: 'Malta, IL',
      sitemapImageTitle: 'Servicio de patio en Malta IL',
      sitemapImageCaption: 'Trabajo de patio terminado por Hernandez Landscape & Tree Service LLC para el área de Malta.'
    }
  },
  {
    slug: 'genoa-il',
    ownsEn: false,
    image: '/hernandez_images/google-profile-2026-tree-climber-roofline.jpg',
    es: {
      title: 'Jardinería y árboles en Genoa, IL | Hernandez Landscape',
      description:
        'Corte de pasto, poda y retiro de árboles y limpieza de patios en Genoa, IL. Pregunte por nieve según disponibilidad: (815) 501-1478.',
      ogDescription:
        'Corte de pasto, servicio de árboles y limpieza para casas y negocios de Genoa. Consulte la disponibilidad de nieve de temporada.',
      imageAlt: 'Miembro del equipo de Hernandez trabajando en un árbol cerca del techo de una casa',
      kicker: 'Genoa, Illinois',
      h1: 'Corte de pasto, árboles y limpieza en Genoa',
      intro:
        'Hernandez Landscape & Tree Service LLC, un equipo familiar del condado de DeKalb, atiende solicitudes de corte de pasto, poda y retiro de árboles y limpieza de patios en Genoa. Pregunte por el servicio de nieve en invierno según disponibilidad. Lo atendemos en español.',
      ctaText: 'Pida su presupuesto en Genoa',
      ctaHref: '/?service=tree-service#quote',
      cardsTitle: 'Servicios disponibles en Genoa',
      cards: [
        { href: '/lawn-care/', h3: 'Mantenimiento de pasto', p: 'Corte, orillado y recorte regular para mantener sano el pasto de Genoa de primavera a otoño.' },
        { href: '/tree-removal/', h3: 'Poda y retiro de árboles', p: 'Poda cuidadosa, retiros completos, destoconado y limpieza después de tormentas según disponibilidad.' },
        { href: '/snow-removal/', h3: 'Servicio de nieve en invierno', p: 'Retiro de nieve de entradas y lotes pequeños en Genoa durante las tormentas, según disponibilidad.' }
      ],
      nearH2: 'Un equipo del condado de DeKalb que cubre Genoa',
      nearP:
        'El negocio opera desde DeKalb y programa trabajo en todo el condado, así que en Genoa es fácil pedir limpiezas de una sola vez, visitas regulares de pasto o trabajo de árboles.',
      faqTitle: 'Preguntas frecuentes en Genoa',
      faq: [
        { q: '¿Van a Genoa para presupuestos?', a: 'Sí. Los presupuestos son gratis para propiedades de Genoa, y los trabajos grandes o combinados se programan con anticipación.' },
        { q: '¿Pueden retirar un árbol dañado en Genoa?', a: 'El equipo atiende solicitudes de poda, retiro, destoconado y limpieza después de tormentas según disponibilidad. Llame para confirmar el siguiente paso.' },
        { q: '¿Atienden en español?', a: 'Sí. Llame al (815) 501-1478 y explique su proyecto en español con confianza.' }
      ],
      breadcrumbCity: 'Genoa, IL',
      sitemapImageTitle: 'Servicio de árboles en Genoa IL',
      sitemapImageCaption: 'Trabajo de árboles de Hernandez Landscape & Tree Service LLC para el área de Genoa.'
    }
  },
  {
    slug: 'kingston-il',
    ownsEn: false,
    image: '/hernandez_images/google-profile-2026-completed-yard-equipment.jpg',
    es: {
      title: 'Pasto y jardinería en Kingston, IL | Hernandez Landscape',
      description:
        'Corte de pasto, jardinería, retiro de árboles y limpieza de temporada para Kingston, IL. Hernandez Landscape — llame al (815) 501-1478.',
      ogDescription:
        'Corte de pasto, jardinería, retiro de árboles y limpieza de temporada para propiedades de Kingston.',
      imageAlt: 'Trabajo de patio terminado con equipo de Hernandez Landscape en el sitio',
      kicker: 'Kingston, Illinois',
      h1: 'Corte de pasto, árboles y limpieza en Kingston',
      intro:
        'Hernandez Landscape & Tree Service LLC recibe solicitudes de corte de pasto, mantenimiento de jardines, poda y retiro de árboles y limpieza de temporada en Kingston. Pregunte por el servicio de nieve según disponibilidad. El trabajo se coordina desde DeKalb y lo atendemos en español.',
      ctaText: 'Pida su presupuesto en Kingston',
      ctaHref: '/?service=landscaping#quote',
      cardsTitle: 'Servicios de patio en Kingston',
      cards: [
        { href: '/lawn-care/', h3: 'Corte de pasto', p: 'Corte, recorte y orillado para los patios de Kingston durante la temporada, según la ruta y la disponibilidad.' },
        { href: '/tree-removal/', h3: 'Retiro y poda de árboles', p: 'Poda, retiro de árboles, molienda de tocones y acarreo; confirme el alcance de la limpieza en su cotización.' },
        { href: '/snow-removal/', h3: 'Limpieza de temporada y nieve', p: 'Limpiezas de primavera y otoño más retiro de nieve para entradas de Kingston, según disponibilidad.' }
      ],
      nearH2: 'Coordinado desde la base en DeKalb',
      nearP:
        'El equipo coordina desde DeKalb las solicitudes de Kingston para corte de pasto, limpiezas y trabajo de árboles. Pida una cotización para revisar el alcance y la disponibilidad.',
      faqTitle: 'Preguntas frecuentes en Kingston',
      faq: [
        { q: '¿Cortan pasto en Kingston?', a: 'Sí. Hay rutas de corte y recorte disponibles en Kingston según la temporada y la disponibilidad.' },
        { q: '¿Hacen limpieza de primavera u otoño?', a: 'Sí. La limpieza puede incluir hojas, ramas, camas de jardín y renovación general del patio.' },
        { q: '¿Atienden en español?', a: 'Sí. Llame al (815) 501-1478 y con gusto revisamos su proyecto en español.' }
      ],
      breadcrumbCity: 'Kingston, IL',
      sitemapImageTitle: 'Servicio de patio en Kingston IL',
      sitemapImageCaption: 'Trabajo de patio terminado por Hernandez Landscape & Tree Service LLC para el área de Kingston.'
    }
  }
];

// English service pages that have a Spanish twin: Spanish pages link the twin.
const ES_TWINS = new Set(['/lawn-care/', '/tree-removal/', '/snow-removal/', '/landscaping-design/', '/gutter-cleaning/', '/pressure-washing/', '/leaf-removal/', '/emergency-tree-removal/', '/tree-trimming-stump-grinding/']);
// Spanish pages keep Spanish URLs: twins, and the Spanish home for home anchors
// ("/#services", "/?service=…#quote").
// Intrinsic size of a JPEG or PNG, for the hero image's width/height (no layout
// shift; 08 img-dims-missing, 06 C11).
function imageSize(rel) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; i + 9 < b.length; i += 2 + b.readUInt16BE(i + 2)) {
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  }
  throw new Error(`no image size: ${rel}`);
}
const pageHref = (href, lang) => (lang === 'es' && (ES_TWINS.has(href) || /^\/[?#]/.test(href)) ? `/es${href}` : href);
const enUrl = (c) => `${SITE}/service-areas/${c.slug}/`;
const esUrl = (c) => `${SITE}/es/service-areas/${c.slug}/`;

/* ------------------------------------------------------------------------ */
/* Rendering                                                                  */
/* ------------------------------------------------------------------------ */

function hreflangLines(city, indent) {
  return [
    `${indent}${HREFLANG_START}`,
    `${indent}<link rel="alternate" hreflang="en" href="${enUrl(city)}" />`,
    `${indent}<link rel="alternate" hreflang="es" href="${esUrl(city)}" />`,
    `${indent}<link rel="alternate" hreflang="x-default" href="${enUrl(city)}" />`,
    `${indent}${HREFLANG_END}`
  ].join('\n');
}

function jsonLd(city, lang) {
  const t = city[lang];
  const url = lang === 'es' ? esUrl(city) : enUrl(city);
  const home = lang === 'es' ? 'Inicio' : 'Home';
  const areas = lang === 'es' ? 'Áreas de servicio' : 'Service Areas';
  const doc = {
    '@context': 'https://schema.org',
    '@graph': [
      // Round 6 (06 C1/C2): the one business node, from schema.jsonld.
      businessNode(`${SITE}${city.image}`),
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: home, item: lang === 'es' ? `${SITE}/es/` : `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: areas, item: lang === 'es' ? `${SITE}/es/service-areas/` : `${SITE}/service-areas/` },
          { '@type': 'ListItem', position: 3, name: t.breadcrumbCity, item: url }
        ]
      },
      ...(city.faqSchema === false ? [] : [{
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        inLanguage: lang,
        mainEntity: t.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      }])
    ]
  };
  return JSON.stringify(doc, null, 2)
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n');
}

function renderPage(city, lang) {
  const t = city[lang];
  const url = lang === 'es' ? esUrl(city) : enUrl(city);
  const quoteLabel = lang === 'es' ? 'Cotización gratis' : 'Get Free Quote';
  const quoteUrl = lang === 'es' ? '/es/#quote' : '/#quote';
  const cards = t.cards
    .map(
      (card) =>
        `            <a href="${pageHref(card.href, lang)}" class="rounded-lg bg-white p-6 shadow-md"><h3 class="font-bold text-green-900">${card.h3}</h3><p class="mt-3 text-sm text-gray-600">${card.p}</p></a>`
    )
    .join('\n');
  const moreLink = (href, label) => `<a href="${pageHref(href, lang)}" class="font-semibold text-green-800 hover:underline">${label}</a>`;
  const moreServices = lang === 'es'
    ? `También en esta zona: ${moreLink('/tree-trimming-stump-grinding/', 'poda y molienda de tocones')}, ${moreLink('/emergency-tree-removal/', 'retiro de árboles de emergencia')}, ${moreLink('/leaf-removal/', 'recolección de hojas')} y ${moreLink('/gutter-cleaning/', 'limpieza de canaletas')}.`
    : `Also in this area: ${moreLink('/tree-trimming-stump-grinding/', 'tree trimming and stump grinding')}, ${moreLink('/emergency-tree-removal/', 'emergency tree removal')}, ${moreLink('/leaf-removal/', 'leaf removal')}, and ${moreLink('/gutter-cleaning/', 'gutter cleaning')}.`;
  const faq = t.faq
    .map(
      (f) =>
        `              <div><h3 class="font-bold">${f.q}</h3><p class="mt-2 text-sm text-gray-600">${f.a}</p></div>`
    )
    .join('\n');
  const ogLocale = lang === 'es' ? '\n    <meta property="og:locale" content="es_US" />' : '';
  const stormBand = lang === 'es'
    ? '<div class="storm-band" data-storm-band hidden role="region" aria-label="Aviso de tormenta"><span>¿Daños por tormenta? Llame para consultar la disponibilidad</span><a class="storm-call" href="tel:18155011478">Llame al (815) 501-1478</a><a href="/es/emergency-tree-removal/">Ayuda de emergencia</a></div>'
    : '<div class="storm-band" data-storm-band hidden role="region" aria-label="Storm notice"><span>Storm damage? Call about tree service availability</span><a class="storm-call" href="tel:18155011478">Call (815) 501-1478</a><a href="/emergency-tree-removal/">Emergency tree help</a></div>';

  return `<!doctype html>
${BANNER}
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${t.title}</title>
    <meta name="description" content="${t.description}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${url}" />
    ${HREFLANG_START}
    <link rel="alternate" hreflang="en" href="${enUrl(city)}" />
    <link rel="alternate" hreflang="es" href="${esUrl(city)}" />
    <link rel="alternate" hreflang="x-default" href="${enUrl(city)}" />
    ${HREFLANG_END}
    <meta property="og:title" content="${t.title}" />
    <meta property="og:description" content="${t.ogDescription}" />
    <meta property="og:image" content="${SITE}${city.image}" />
    <meta property="og:image:alt" content="${t.imageAlt}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="business.business" />
    <meta property="og:site_name" content="Hernandez Landscape & Tree Service LLC" />${ogLocale}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${t.title}" />
    <meta name="twitter:description" content="${t.ogDescription}" />
    <meta name="twitter:image" content="${SITE}${city.image}" />
    <meta name="twitter:image:alt" content="${t.imageAlt}" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <link rel="icon" type="image/png" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" href="/favicon-16x16.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.json" />
    <meta name="theme-color" content="#153b2f" />
    <link rel="stylesheet" href="/assets/css/site.css?v=20261028refine" />
    <!-- Growth Rings: self-hosted fonts and icons, then the design layer -->
    <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/big-shoulders-display-v24-latin-var.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/public-sans-v21-latin-var.woff2" crossorigin />
  </head>
  <body class="site-body bg-gray-50">
    <a class="skip-link" href="#main-content">${lang === 'es' ? 'Saltar al contenido principal' : 'Skip to main content'}</a>
${renderSiteHeader({ lang, alt: altFor(lang === 'es' ? `/es/service-areas/${city.slug}/` : `/service-areas/${city.slug}/`), quoteHref: quoteUrl })}
    ${stormBand}

    <main id="main-content" class="pt-28">
      <section class="bg-white">
        <div class="container mx-auto grid gap-8 px-4 py-14 lg:grid-cols-[1fr_0.9fr] lg:items-center">
          <div>
            <p class="mb-3 text-sm font-bold uppercase tracking-wide text-green-700">${t.kicker}</p>
            <h1 class="text-4xl font-black leading-tight text-gray-900 md:text-5xl">${t.h1}</h1>
            <p class="mt-5 text-lg leading-relaxed text-gray-600">${t.intro}</p>
            <div class="mt-7 flex flex-col gap-3 sm:flex-row">
              <a href="${pageHref(t.ctaHref, lang)}" class="rounded-full bg-green-600 px-7 py-3 text-center font-bold text-white hover:bg-green-700">${t.ctaText}</a>
              <a href="tel:18155011478" class="rounded-full border-2 border-green-700 px-7 py-3 text-center font-bold text-green-800 hover:bg-green-50">(815) 501-1478</a>
            </div>
          </div>
          <img src="${city.image}" alt="${t.imageAlt}" width="${imageSize(city.image)[0]}" height="${imageSize(city.image)[1]}" class="h-96 w-full rounded-lg object-cover shadow-xl" />
        </div>
      </section>

      <section class="py-14">
        <div class="container mx-auto px-4">
          <h2 class="text-3xl font-bold text-gray-900">${t.cardsTitle}</h2>
          <div class="mt-8 grid gap-6 ${t.cards.length === 4 ? 'md:grid-cols-2' : 'md:grid-cols-3'}">
${cards}
          </div>${t.project ? `
          <p class="mt-6 text-sm text-gray-700">${t.project.intro} ${moreLink(t.project.href, t.project.label)}.</p>` : ''}
          <p class="mt-8 text-gray-600">${moreServices}</p>
        </div>
      </section>

      <section class="bg-white py-14">
        <div class="container mx-auto grid gap-8 px-4 lg:grid-cols-2">
          <div>
            <h2 class="text-2xl font-bold text-gray-900">${t.nearH2}</h2>
            <p class="mt-4 text-gray-600">${t.nearP}</p>
          </div>
          <div class="rounded-lg bg-green-50 p-6">
            <h2 class="text-2xl font-bold text-gray-900">${t.faqTitle}</h2>
            <div class="mt-5 space-y-5">
${faq}
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="bg-gray-900 py-8 text-center text-white">
      ${SOIL}
      <p class="text-sm text-gray-400">&copy; 2026 Hernandez Landscape & Tree Service LLC. 1029 Lewis St, DeKalb, IL 60115 | (815) 501-1478</p>${lang === 'es' ? `\n      <p class="mt-3 text-xs"><a href="/" hreflang="en" class="inline-block py-2 text-gray-300 underline">Sitio en inglés</a></p>` : ''}
    </footer>

    <script type="application/ld+json">
${jsonLd(city, lang)}
    </script>
  <script src="/assets/js/service-nav.js" defer></script>
  <script src="/assets/js/analytics.js" defer></script>
  <script src="/assets/js/mobile-call-cta.js?v=20261028nav" defer></script>
  <script src="/assets/js/rings.js?v=20260927a" defer></script>
  </body>
</html>
`;
}

/* ------------------------------------------------------------------------ */
/* hreflang injection into hand-written EN pages                              */
/* ------------------------------------------------------------------------ */

function injectHreflang(html, city) {
  const indentMatch = html.match(/^([ \t]*)<link rel="canonical"/m);
  const indent = indentMatch ? indentMatch[1] : '    ';
  const block = hreflangLines(city, indent);

  const startIdx = html.indexOf(HREFLANG_START);
  if (startIdx !== -1) {
    const endIdx = html.indexOf(HREFLANG_END);
    if (endIdx === -1) throw new Error(`${city.slug}: HREFLANG start marker without end marker`);
    const before = html.slice(0, html.lastIndexOf('\n', startIdx) + 1);
    const nnl = html.indexOf('\n', endIdx);
    const after = nnl !== -1 ? html.slice(nnl) : html.slice(endIdx + HREFLANG_END.length);
    return `${before}${block}${after}`;
  }

  const canonicalLine = html.match(/^[ \t]*<link rel="canonical"[^\n]*\n/m);
  if (!canonicalLine) throw new Error(`${city.slug}: no canonical link found to anchor hreflang block`);
  return html.replace(canonicalLine[0], `${canonicalLine[0]}${block}\n`);
}

/* ------------------------------------------------------------------------ */
/* sitemap block                                                              */
/* ------------------------------------------------------------------------ */

function sitemapEntry(loc, image, title, caption, lastmod = LASTMOD) {
  return [
    '  <url>',
    `    <loc>${loc}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    '    <changefreq>monthly</changefreq>',
    '    <priority>0.7</priority>',
    '    <image:image>',
    `      <image:loc>${SITE}${image}</image:loc>`,
    `      <image:title>${title}</image:title>`,
    `      <image:caption>${caption.replaceAll('&', '&amp;')}</image:caption>`,
    '    </image:image>',
    '  </url>'
  ].join('\n');
}

function sitemapBlock() {
  const entries = [];
  for (const city of CITY_PAGES) {
    if (city.ownsEn) {
      entries.push(sitemapEntry(enUrl(city), city.image, city.en.sitemapImageTitle, city.en.sitemapImageCaption));
    }
    entries.push(sitemapEntry(esUrl(city), city.image, city.es.sitemapImageTitle, city.es.sitemapImageCaption, city.lastmod));
  }
  return `  ${SITEMAP_START}\n${entries.join('\n')}\n  ${SITEMAP_END}`;
}

function updateSitemap(xml) {
  const block = sitemapBlock();
  const startIdx = xml.indexOf(SITEMAP_START);
  if (startIdx !== -1) {
    const endIdx = xml.indexOf(SITEMAP_END);
    if (endIdx === -1) throw new Error('sitemap.xml: LOCAL-PAGES start marker without end marker');
    const before = xml.slice(0, xml.lastIndexOf('\n', startIdx) + 1);
    const nnl = xml.indexOf('\n', endIdx);
    const after = nnl !== -1 ? xml.slice(nnl) : xml.slice(endIdx + SITEMAP_END.length);
    return `${before}${block}${after}`;
  }
  return xml.replace(/^<\/urlset>/m, `${block}\n</urlset>`);
}

/* ------------------------------------------------------------------------ */
/* run                                                                        */
/* ------------------------------------------------------------------------ */

const outputs = [];

for (const city of CITY_PAGES) {
  if (city.ownsEn) {
    outputs.push({ rel: `service-areas/${city.slug}/index.html`, content: renderPage(city, 'en') });
  } else {
    const rel = `service-areas/${city.slug}/index.html`;
    const existing = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    outputs.push({ rel, content: injectHreflang(existing, city) });
  }
  outputs.push({ rel: `es/service-areas/${city.slug}/index.html`, content: renderPage(city, 'es') });
}

outputs.push({ rel: 'sitemap.xml', content: updateSitemap(fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8')) });

const drifted = [];
for (const output of outputs) {
  const { rel } = output;
  // Round 5: the icons on each page come with that page's inline sprite. Round 6:
  // the hand-written English town pages keep the one business node too.
  const content = rel.endsWith('.html') ? withIconSprite(applyBusinessNode(output.content)) : output.content;
  const abs = path.join(ROOT, rel);
  const current = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
  if (current === content) continue;
  drifted.push(rel);
  if (!CHECK) {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
}

if (CHECK) {
  if (drifted.length) {
    console.error(`generate_local_pages --check: ${drifted.length} file(s) out of sync:`);
    for (const rel of drifted) console.error(`  - ${rel}`);
    console.error('Run: node scripts/generate_local_pages.js');
    process.exit(1);
  }
  console.log(`generate_local_pages --check: ${outputs.length} files in sync.`);
} else {
  console.log(`generate_local_pages: ${outputs.length} files managed, ${drifted.length} written.`);
  for (const rel of drifted) console.log(`  ~ ${rel}`);
}
