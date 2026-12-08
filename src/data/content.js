// ============================================
// Site Configuration
// ============================================
export const siteConfig = {
  name: 'Carlton Lindsay',
  title: 'Carlton Lindsay — Design Engineer',
  // Tagline decided 2026-07-02. Alternates Carlton is still considering:
  // "Designer who debugs. Engineer who dreams." / "Designer who deploys. Engineer who delights."
  description:
    'Designer who deploys. Engineer who dreams. I build what I design. Carlton Lindsay is a Design Engineer building AI-native interfaces at Futurity Systems: knowledge graphs, multi-agent pipeline UIs, and research tools.',
  url: 'https://carlton.dev',
  social: {
    linkedin: 'https://linkedin.com/in/carltonl',
    github: 'https://github.com/Carlton-L',
    email: 'carlton@carlton.dev',
  },
  keywords: [
    'Carlton Lindsay',
    'Design Engineer',
    'Design Technologist',
    'AI Interfaces',
    'React Developer',
    'TypeScript',
    'Data Visualization',
    'Knowledge Graphs',
    'Interaction Design',
    'AI-Native Product Design',
    'Creative Technologist',
  ],
};

// ============================================
// Categories
// ============================================
export const categories = [
  {
    number: '01',
    title: 'AI-Native Interfaces',
    subtitle: 'Production tools where humans steer AI systems: graphs, pipelines, and research platforms',
    description:
      'Production React applications for working with AI systems: knowledge-graph visualization, multi-agent pipeline UIs, and tools that turn LLM output into something people can actually reason about.',
    count: '5 projects',
    slug: 'apps-systems',
    accent: 'accent-1',
    image: '/images/categories/apps-systems.jpg',
  },
  {
    number: '02',
    title: 'Product & Systems',
    subtitle: 'Products built end to end, from the research to the failure states',
    description:
      'Full products where the design and the engineering are one decision: what can go wrong, what the person sees when it does, and the code that decides it.',
    count: '1 project',
    slug: 'product-systems',
    accent: 'accent-1',
    image: '/images/categories/product-systems.jpg',
  },
  {
    number: '03',
    title: 'Experiences & Hardware',
    subtitle: 'Installations, robotics, and interactions that bridge physical and digital space',
    description:
      'A decade of hardware prototyping: Apple Vision Pro labs, robotics, sensor-driven installations. The build-first instinct behind the software work.',
    count: '4 projects',
    slug: 'experiences',
    accent: 'accent-2',
    image: '/images/categories/experiences.jpg',
  },
  {
    number: '04',
    title: 'Research & Writing',
    subtitle: 'Qualitative research and thinking on AI, learning, and human capability',
    description:
      'Design research and writing on how AI should augment human capability, from qualitative studies on skill development to notes on AI-native workflows.',
    count: '1 project',
    slug: 'research',
    accent: 'accent-3',
    image: '/images/categories/research.jpg',
  },
];

// ============================================
// All Projects
// ============================================
export const projects = [
  {
    title: 'FAST',
    description:
      'Futurity Analysis & Synthesis Tools: an AI research and foresight platform with knowledge-graph visualization, node-based analysis workflows, and LLM-driven invention tools used by research and innovation teams.',
    meta: '2025–2026 — Lead Frontend Engineer & Lead UX/UI Designer · Futurity Systems',
    category: 'AI-Native Interfaces',
    categorySlug: 'apps-systems',
    image: '/images/projects/fast/cover.jpg',
    slug: 'fast',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'the research platform behind the engine',
    accent: 'accent-1',
    tags: ['React', 'TypeScript', 'Cosmograph', 'React Flow', 'LLM Tools', 'Design System'],
    featured: true,
    hasCustomPage: true,
    facts: {
      role: 'Lead Frontend Engineer & Lead UX/UI Designer',
      year: '2025–2026',
      stack: 'React, TypeScript, Chakra UI, Cosmograph, React Flow, D3',
      company: 'Futurity Systems',
    },
    caseStudy: [
      {
        heading: 'What it is',
        body: [
          'FAST is Futurity Analysis & Synthesis Tools, a research and foresight platform. Underneath is a knowledge network: subjects linked to the organizations, press, patents, papers and books that mention them. On top are labs, where a team sets goals, gathers subjects and runs analysis tools against them.',
          'Every screen went through my hands twice, once as a design and once as a React build. Where the interface needed something the API didn’t have yet, I added it.',
        ],
      },
      {
        heading: 'The subject page',
        body: [
          'Every subject has a page, built in layers. The ground is the network: a GPU graph of everything connected to the subject, one color per entity type. Glass cards on top carry its identity and three indices. Below sit trends, forecasts and related subjects, each section loading on its own.',
          'Organizations, patents, press, papers and books get the same page, configured per type. Learn to read one and you can read them all.',
        ],
      },
      { heading: 'Move through the network', body: ['Click a node and the camera glides to it. If it is a subject, one button walks you onto its page and into its own graph.'] },
      { heading: 'Honest waiting', body: ['Index math takes time. The page polls with backoff and says so in plain words, from Calculating to Attempt 9 of 10.'] },
      { heading: 'Overview to detail in one click', body: ['Click Patents on a stat card and the page scrolls to the forecast chart with the patent series already selected.'] },
      {
        heading: 'Skill to interface',
        body: [
          'In FAST a workspace is called a lab: a name, goals, and subjects sorted into categories. By hand that means a lot of searching before any research starts.',
          'A Claude skill already built labs from a brief, outside FAST. I turned it into Lab Builder, an interface inside FAST. It shows up in two places: as a choice when you create a lab, and as the first tool on a lab’s Plan tab, where it reviews the goals and categories and suggests changes.',
        ],
      },
      { heading: 'One question at a time', body: ['Five short questions, one per screen, answered in your own words. The problem questions take “I’m not sure yet”: Lab Builder drafts those fields anyway and marks them for you to check. Then up to two follow-ups, only when the answer would change the draft, each with suggested answers as buttons.'] },
      { heading: 'Name every wait', body: ['Every wait names the work and how long it usually takes: “Searching the database for each goal, then judging what fits. One to two minutes.” The demo below checks off each step as it finishes.'] },
      { heading: 'Show where it came from', body: ['The model picks subjects from the database search results and nothing else, so a pick that wasn’t there is dropped before it reaches the board. Every subject on the board has a page you can open.'] },
      { heading: 'Change it in your own words', body: ['“Drop the hydrogen category and find five more on storage.” Ask as often as you like. Each revision says what changed, quotes what you asked, and can be undone. Your own edits survive the next revision.'] },
      { heading: 'Try it', body: ['A recreation of Lab Builder with a scripted model, so it answers the same way every time. Everything in it is clickable. Ask for a change at the end and watch the board move.'] },
      { heading: 'By hand still feels good', body: ['Some people want to explore before they commit, so the manual path had to stand on its own. Walking the knowledge graph from subject to subject is one of the main ways people find related subjects to add. Both paths end on the same board, where every action applies at once, syncs in the background, and a removal comes with an eight second undo.'] },
      {
        heading: 'Outcome',
        body: [
          'FAST is where the patterns I use everywhere now got their first real test: progressive disclosure for dense data, interfaces that act at once and can take it back, and AI that shows what it is doing, where its answer came from, and how to change it. The Engine case study goes further into that last one.',
        ],
      },
    ],
  },
  {
    title: 'Futurity Engine',
    description:
      'A multi-agent research engine that streams its reasoning into a live, GPU-accelerated knowledge graph. Watch AI agents gather papers, patents, and signals in real time.',
    meta: '2026 — UI Concept, Frontend & Backend Contributions · Futurity Systems',
    category: 'AI-Native Interfaces',
    categorySlug: 'apps-systems',
    image: '/images/projects/futurity-engine/cover.jpg',
    slug: 'futurity-engine',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'watch the machine think',
    accent: 'accent-1',
    tags: ['React', 'SSE Streaming', 'Multi-Agent AI', 'WebGL Graphs', 'FastAPI'],
    featured: true,
    hasCustomPage: true,
    facts: {
      role: 'UI Concept Prototype, Frontend, Backend Contributions',
      year: '2026',
      stack: 'React, TypeScript, Cosmograph, FastAPI, SSE, Docker',
      company: 'Futurity Systems',
    },
    caseStudy: [
      {
        heading: 'What it is',
        body: [
          'The Futurity Engine turns a lab and a question into a research report. A run is a pipeline of about 160 steps: research jobs that read the web and file what they find, analysts that work from data and facts, a red team that argues with them, and writers that build the report one section at a time, citing every number.',
          'The Engine was our CEO’s idea. I gave it its first interface, built its visual system, and designed how a long run shows itself to the person waiting on it.',
        ],
      },
      {
        heading: 'My take',
        body: [
          'This is my own frame for judging an AI system, this one included. A run like this takes minutes to hours, and you act on what it writes. I think you can trust it only if you can do three things: see what it is doing, ask where any part came from, and change exactly what you need to change. I call this the trust triangle.',
        ],
      },
      {
        heading: 'How it works',
        body: [
          'The work splits into workstreams. Groundwork gets the lab and researches the question. Engineering, Science and Business each analyze their own data. Synthesis works across them. A step starts as soon as its own inputs are ready, so many run at once.',
          'Runs take minutes to hours, and an interrupted run resumes without redoing finished steps. For that long, the person waiting needs to see what is happening.',
        ],
      },
      {
        heading: 'The first workflow view',
        body: [
          'The Engine’s own workflow screen draws every step and every wire of a run at once: about 160 steps in one picture. It was good to watch while it built and hard to read after. Finding why one section of the report said what it said meant following wires by eye.',
        ],
      },
      {
        heading: 'The redesign',
        body: [
          'The redesign shows the run in three layers. Five workstreams first, each saying what it gives the report. Open one and you see its blocks; open a block and you see the engine’s own steps. Select anything for its contract, what is inside it, and what happened in this run.',
          'It is being built into the product now. The demo below is a recreation of the design on a made-up run.',
        ],
      },
      {
        heading: 'What you can change',
        body: [
          'Before a run you edit the pipeline: add, remove or rewire a step, or change its settings. During a run you decide what happens when research fails. After a run you can rerun one block with new parameters or an added instruction, or rewrite one section of the report. Everything you didn’t touch stays as it was.',
        ],
      },
      {
        heading: 'Outcome',
        body: [
          'The Engine runs as a multi-service stack with resumable checkpoints, and the interface stays responsive through runs that take most of an hour. It is where I test the three things I ask of every AI interface: that you can watch it, trace it, and steer it.',
          'The Engine is client software, so everything on this page is a recreation on made-up data.',
        ],
      },
    ],
  },
  {
    title: 'carlton.dev',
    description:
      'This site, built as a live dataflow patch. Every content block is a typed operator, the cables route real messages on a small vanilla-JS runtime, the dither background comes from a visible operator chain you can tweak, and node placement is authored as ASCII grid-areas resolved at runtime.',
    meta: '2026 — Design & Build (solo) · Personal',
    category: 'Design Engineering',
    categorySlug: 'apps-systems',
    slug: 'carlton-dev',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'this site, built as a live patch',
    accent: 'accent-1',
    liveUrl: 'https://carlton.dev',
    tags: ['Astro', 'Vanilla JS', 'Canvas', 'Design System', 'React Islands'],
    featured: true,
    hasCustomPage: true,
    facts: {
      role: 'Design & Build (solo)',
      year: '2026',
      stack: 'Astro 6, React islands, Tailwind 4, vanilla JS patch runtime',
      company: 'Personal',
    },
  },
  {
    title: 'Futurescaper',
    description:
      'A futures-exploration tool for mapping scenario spaces: custom graph layouts and AI orchestration for navigating possible futures.',
    meta: '2025–2026 — Design & Full-Stack Development · Futurity Systems',
    category: 'AI-Native Interfaces',
    categorySlug: 'apps-systems',
    image: '/images/projects/futurescaper/cover.jpg',
    slug: 'futurescaper',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'a metro map for possible futures',
    accent: 'accent-1',
    liveUrl: 'https://futurescape.futurity.science',
    tags: ['React', 'TypeScript', 'Graph Layouts', 'AI Orchestration', 'Data Viz'],
    featured: true,
    facts: {
      role: 'Design & Full-Stack Development (solo rebuild)',
      year: '2025–2026',
      stack: 'React, TypeScript, custom graph layouts, LLM orchestration, full-stack build',
      company: 'Futurity Systems',
      live: 'futurescape.futurity.science',
    },
    caseStudy: [
      {
        heading: 'What it is',
        body: [
          'Consequence mapping is a way to explore what a change might set in motion before you decide on it. You ask what follows, then what follows from that. Seven categories (social, technological, economic, environmental, political, legal, ethical) push people to think outside their own field.',
          'The method started on post-its, moved to Miro, and then to a colleague’s AI proof of concept. I rebuilt that into a workspace: the design, the frontend and the backend.',
        ],
      },
      {
        heading: 'The problem',
        body: [
          'In a workshop, people write every card themselves and remember where they put it. Here the AI writes dozens in a few minutes, and the reader has seen none of them before.',
          'The proof of concept showed that generating the map works. The design problem left was reading it.',
        ],
      },
      {
        heading: 'Read a card',
        body: [
          'One card says what kind of consequence it is, and whether it is good or bad, before you read a word of it.',
        ],
      },
      {
        heading: 'Follow a path',
        body: [
          'From any card you can see how it follows from the scenario, step by step, and the rest of the map stays where it was.',
        ],
      },
      {
        heading: 'See the whole map',
        body: [
          'Zoomed out, the map shows which kinds of consequence pile up, and where each branch goes.',
        ],
      },
      {
        heading: 'Design for what deserves attention',
        body: [
          'The first card gave every attribute about the same weight. I asked people which consequence interested them, and why. Category came up again and again, often with sentiment. Impact mattered when it was critical. Order by itself rarely did.',
          'So category and sentiment lead. Critical impact gets a flag. Everything else moves to one quiet line. Nothing was removed.',
        ],
      },
      {
        heading: 'Follow one path',
        body: [
          'I borrowed from the Barcelona metro map. It lets you follow one trip without reading the whole network first.',
          'Each link takes the colour of its category and runs in straight and diagonal segments, like a line on a transit map. Select a card and its route back to the scenario gets thicker. The other cards dim and stay where they are, so you can follow one relationship and still know where you are on the map.',
        ],
      },
      {
        heading: 'The whole map',
        body: [
          'Zoomed out, the words are gone. What is left has to carry the reading. The frame colour says which category. The fill says good, bad or neutral. Each branch keeps to its own region.',
          'One look tells you which kinds of consequence pile up, and where.',
        ],
      },
      {
        heading: 'The layout',
        body: [
          'The first auto-arrange stopped cards overlapping and did nothing else. I could see the result was hard to read. I couldn’t say exactly what a good layout was.',
          'So I took a real map and arranged it myself, card by card, until I liked it.',
        ],
      },
      {
        heading: 'From target to candidates',
        body: [
          'Then I wrote down what I liked about it. Those lines became the brief.',
          'Claude wrote candidate algorithms, and a page that drew the same maps with each one. I compared them by eye, two at a time. The constraints, the trade-offs I accepted and the integration were mine.',
        ],
      },
      {
        heading: 'The test',
        body: [
          'The layout that shipped is a pure function. Three maps have every card position saved. If a change moves a card, this test says so. It catches surprises. It can’t prove that every layout is good.',
        ],
      },
      {
        heading: 'Why record decisions',
        body: [
          'AI now writes a large share of the code I ship. I still own what gets specified, reviewed and accepted.',
          'Code can pass every functional check and still go against a design decision. A second kind of tooltip works. A button that throws away someone’s layout works. I wanted the reasons to live somewhere more durable than my head or a conversation with an agent.',
        ],
      },
      {
        heading: 'Decision, convention, rule',
        body: [
          'A decision covers one choice. When the same reasoning comes up a few times, I write it once as a convention. The part of a convention that a script can check becomes a rule.',
          'Most choices stay decisions. A small fix that follows an existing pattern needs none of this.',
        ],
      },
      {
        heading: 'Example',
        body: [
          'Auto-arrange rebuilds a map’s whole layout. On a map someone arranged by hand, that throws their work away. The four cards below follow that one decision from the record to the product.',
        ],
      },
      {
        heading: 'Example: the decision',
        body: [
          'Ask first, then offer undo. A fresh map that nobody has touched still arranges itself at the end of a build.',
        ],
      },
      {
        heading: 'Example: the convention',
        body: [
          'Upgrades and publishing needed the same answer, so the reasoning was written once.',
        ],
      },
      {
        heading: 'Example: the code',
        body: [
          'The line that holds the question points back to the record.',
        ],
      },
      {
        heading: 'Try it',
        body: [
          'This is the product’s own map, on a recorded run. Press play to watch it build. Then select a card to follow its path, open its sources, balance the thin categories, and auto-arrange. Everything is clickable.',
        ],
      },
      {
        heading: 'Outcome',
        body: [
          'Futurescaper is live at futurescape.futurity.science. A scenario becomes a map you can read one card at a time, follow along one path, and take in whole. A finished map also turns into a report. The decisions behind it sit in the repository, next to the code they explain.',
        ],
      },
    ],
  },
  {
    title: 'DomainClaim',
    description:
      'Claim a domain, prove you control it with one DNS record, and watch every step of the check land. Every failure has a name, a reason and one next action.',
    meta: '2026 — Design & Full-Stack Build (solo)',
    category: 'Product & Systems',
    categorySlug: 'product-systems',
    image: '/images/projects/domainclaim/cover.png',
    slug: 'domainclaim',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'proof you can watch',
    accent: 'accent-1',
    liveUrl: 'https://domainclaim-pi.vercel.app',
    tags: ['TypeScript', 'Next.js', 'React', 'DNS', 'Postgres', 'Error States', 'Product Design'],
    featured: true,
    hasCustomPage: true,
    facts: {
      role: 'Design & full-stack build (solo)',
      year: '2026',
      stack: 'Next.js, React, TypeScript, Tailwind, Supabase, Drizzle, Vercel',
      company: 'Personal',
      live: 'domainclaim-pi.vercel.app',
    },
    caseStudy: [
      {
        heading: 'What it is',
        body: [
          'Claim a domain and prove you control it with one DNS TXT record. The check asks your nameservers directly and shows its five steps as they land. Every failure has a name, a reason and one next action.',
        ],
      },
      {
        heading: 'Try it',
        body: [
          'It’s the live app, and everything is clickable. The buttons underneath load each demo state.',
        ],
      },
      {
        heading: 'What goes wrong',
        body: [
          'I started with the ways verification fails, before any screen: a resolver that caches "no record" for an hour, DNS panels that add the domain twice, half-pasted values, the wrong record type, wildcards, dead nameservers, expired tokens. Each one needed its own answer.',
        ],
      },
      {
        heading: 'Ask the source',
        body: [
          'The check asks the zone’s own nameservers, which don’t cache. A record is found as soon as the DNS host publishes it, so there is no "wait 48 hours" anywhere in the product.',
        ],
      },
      {
        heading: 'Whose move is next',
        body: [
          'The first check on a new claim always misses, and a red cross there would call that a fault. So every step sorts by whose move is next: yours (amber), time’s (cyan), or done (green). There is no red.',
        ],
      },
      {
        heading: 'Claim, then prove',
        body: [
          'A pending claim holds nothing, so anyone can start one. One account holds a name at a time, and the database enforces it, so a race can’t get around it.',
        ],
      },
      {
        heading: 'Progressive disclosure',
        body: [
          'The claim page shows the step the person is on and nothing after it. The check’s steps land one at a time. Finished cards dim and stay above, one scroll away.',
        ],
      },
      {
        heading: 'Only real states',
        body: [
          'Every state in the design was checked against the backend’s real types. What the app can’t reach was cut, and a promise in the copy became build work or the copy changed. The stack came last, with one rule: pages never load data.',
        ],
      },
      {
        heading: 'For the code reader',
        body: [
          'DNS sits behind an interface with a scripted fake, so no test touches the network. Failures are values in a typed union, and the message switch is exhaustive: a new failure breaks the build until it has words. An RFC leads the code, and a friction log records every problem I hit using it against real domains.',
          'Each claim shows its site’s real favicon. The server fetches it under tight limits: public addresses, two redirects, raster images, since an SVG can run script. A site without one gets a globe. In the demo, the rail shows real icons next to the .test names, which get the globe.',
        ],
      },
      {
        heading: 'Two passes',
        body: [
          'The design came in two passes. The first was close to a wireframe: what the product shows, when, and how each step behaves. I built the engine under it and tested it against real domains.',
          'The second pass happened away from the codebase, in HTML prototypes only, and was then applied to the working product. The screens changed. The DNS layer and the claim rules stayed as they were.',
        ],
      },
      {
        heading: 'One change at a time',
        body: [
          'I drew three directions from how DNS fails and where the person acts or waits. The timeline won. A later version applied a whole list of changes at once and lost what made it work, so from then on each prototype changed one thing.',
        ],
      },
      {
        heading: 'Outcome',
        body: [
          'DomainClaim is live, and the demo names reach every state above. Designed and not built yet: checking on a schedule while nobody has the claim open, the grace window and the email behind it, transfers between accounts, and a second vantage point.',
        ],
      },
    ],
  },
  {
    title: 'Campus AI — Learning Research',
    description:
      'Design research for an LLM learning platform: 42 surveys and 8 depth interviews with people changing careers, turned into product recommendations Campus AI could act on.',
    meta: '2024 — Design Research · Harbour.Space × Campus AI',
    category: 'Research & Writing',
    categorySlug: 'research',
    image: '/images/projects/campus-ai/cover.jpg',
    slug: 'campus-ai',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'research on how people actually learn with AI',
    accent: 'accent-3',
    tags: ['UX Research', 'AI & Learning', 'Qualitative Methods', 'Strategy'],
    featured: true,
    facts: {
      role: 'Design Researcher (team of 4)',
      year: '2024',
      stack: '42-respondent survey, 8 × 90-min interviews, 1,117 highlights coded across 182 tags',
      company: 'Harbour.Space × Campus AI',
    },
    caseStudy: [
      {
        heading: 'The question',
        body: [
          'Campus AI was building an LLM tool for structured learning and wanted to know who their most motivated users would be. That pointed us at career shifters: mid-career professionals leaving one field for another. Our job was to understand how they pick a new path, how they learn, what keeps them going, and how they know they are making progress.',
        ],
      },
      {
        heading: 'Method',
        body: [
          'A 42-respondent screener found the shifters; eight became 90-minute open-ended interviews across four countries. The four of us coded the transcripts in Dovetail, 1,117 highlighted moments across 182 tags, and built the findings from the patterns that held up across interviews. The excerpts below are the real data, first names only, with the coding intact.',
        ],
      },
      {
        heading: 'How the study was built',
        body: [
          'The research questions came first, four of them, drafted as a team: how shifters choose a path, how they prefer to learn, how they stay motivated, and which tools worked or wasted their time. Everything else was built to answer them. The screener enforced quotas, gender balance, ages 20s through 40s, mostly already mid-shift, so the eight seats went to exactly the people the product bet depended on. We piloted the protocol on a representative participant before running it for real, and we cut screener questions we liked because they would not change who got a seat.',
        ],
      },
      {
        heading: 'How a session ran',
        body: [
          'Each interview was a 90-minute protocol in seven timed movements: rapport and a typical weekday, the shift story, researching the new career, learning methods, challenges, quality of learning, and life after the shift. Stakeholders shadowed with cameras off and asked questions only at the end. After every day of sessions the team debriefed on a fixed template, what surprised us, what mattered to this person, what we would ask differently, and the guide was adjusted between sessions. A topline report shipped within days for fast product decisions; formal coding came after, so speed never substituted for rigor.',
        ],
      },
      {
        heading: 'Shifts start with people, not job boards',
        body: [
          'Nobody described searching for a new life. Shifters keep an open ear: a person, a post, a story of someone who already made the move arrives first, and then the research starts. A learning tool that assumes the journey begins at a search box has missed the first chapter.',
        ],
      },
      {
        heading: 'Transferable skills point, personal interest pulls',
        body: [
          'Every participant weighed the same two factors: what carries over from the old career, and what they actually want to do. Transferable skills made a shift feel feasible and shortened the imagined roadmap. When interest and skills disagreed, interest won, and the extra learning was accepted as the price.',
        ],
      },
      {
        heading: 'Proxy communities do the validating',
        body: [
          'Before anyone paid for a course or quit anything, they checked the move against strangers who had already made it: Reddit threads, reviews, testimony from people one field ahead. It is the densest theme in our coding, and it is how shifters without a network borrow one.',
        ],
      },
      {
        heading: 'They want a playbook for the whole shift',
        body: [
          'Skills were one chapter of the ask. The recurring request was the whole route, phase by phase: what to learn, what to build, who to talk to, when to start applying. Nobody had found the hub that covers breaking out of one career and landing in another, so everyone was assembling it by hand.',
        ],
      },
      {
        heading: 'Progress is something you can show',
        body: [
          'Progress was measured in artifacts: a project that works, a design you can show, a thing carried from course to practice. Certificates surfaced in 11 of 1,117 highlights, almost always as a door pass for specific fields, proof for an interview rather than proof of learning.',
        ],
      },
      {
        heading: 'Human contact: most valued, least supplied',
        body: [
          'What shifters valued most is what self-serve learning supplies least: a person who knows them, looking at their work. Feedback, immediate clarification, personalized guidance, motivation. Participants with mentors moved with confidence; the ones without described submitting work into a void.',
        ],
      },
      {
        heading: 'Time is the currency of the shift',
        body: [
          'Every hour of learning came out of the margins of a full life: around jobs, families, savings runway. Participants defended it with calendars, spreadsheets and self-imposed deadlines. A wrong turn does not cost a learner content, it costs months they had already counted.',
        ],
      },
      {
        heading: 'Give the AI a human face',
        body: [
          'Learners trusted content they could pin to a person: an instructor with a track record, a founder teaching their own product, a face in the comments. So present the AI through visible personas instead of an anonymous engine. We sketched two: Professor AI, the authored voice behind learning guides, and Students AI, the comment layer of other learners. The trust cue that costs nothing: the persona remembers your past sessions and says so.',
        ],
      },
      {
        heading: 'Proxy feedback in the peer gap',
        body: [
          'The peer gap was not abstract: participants submitted work into a void and studied alone across language barriers. Use the AI where the learner has no one to ask: prompts that check in during learning, immediate correction with explanation when a test goes wrong, and critique flows where submitting an artifact returns feedback in the register of a senior peer. Honestly labeled as a stand-in.',
        ],
      },
      {
        heading: 'Destination on screen from day one',
        body: [
          'Learning outcomes are the destination for a GPS: show what the learner will be able to make at the end of each section, up front. And when they take a wrong turn, re-route to the same destination instead of failing them; no red X states, only recalculated routes. Time is why this matters: a wrong turn that costs a month is how shifts die.',
        ],
      },
      {
        heading: 'Build the roadmap against the live job market',
        body: [
          'A job is what career shifters are actually paying for, and the job market is the context employability is measured against. So gather the user\'s career goal, derive waypoints from live posting data, explain how each step serves the goal, and let users nudge the journey with suggested tags. The same mechanism can suggest entirely new paths when performance says the learner is suited to one.',
        ],
      },
      {
        heading: 'What it settled',
        body: [
          'The study still shapes how I design AI products: I optimize for what the person can do afterwards and treat engagement as a side effect, not the goal.',
        ],
      },
    ],
  },
  {
    title: 'GRID — Kinetic Light',
    description:
      'A lamp you sculpt by touch: sixteen motorized cylinders, one number each driving height, brightness and warmth. Running here as a full working sim while the hardware build is in progress.',
    meta: '2026 — Kinetic Light · Sim-First Hardware',
    category: 'Experiences & Hardware',
    categorySlug: 'experiences',
    image: '/images/projects/grid-lamp/cover.jpg',
    slug: 'grid-lamp',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'a lamp you sculpt by touch',
    accent: 'accent-2',
    live: true,
    tags: ['Kinetic Light', 'Three.js', 'Hardware', 'Simulation'],
    facts: {
      role: 'Design, simulation & hardware plan, solo',
      year: '2026',
      stack: 'Vanilla JS + Three.js sim · 28BYJ-48 steppers + tunable-white LEDs (planned)',
      company: 'Personal project',
    },
    caseStudy: [
      {
        heading: 'What it is',
        body: [
          'GRID is a lamp: sixteen frosted cylinders in a 4×4 bed, each on its own lead screw with its own tunable-white LEDs. Hold a cylinder and it rises; hold it again quickly and it lowers. Each cylinder is one number: height, brightness and color temperature all come from it. Low cylinders glow like an 1800 K ember; the light only cools toward the slider ceiling as they rise.',
          'There are static set-points (Full, Night, Off, plus anything you sculpt and save) and four motion patterns: wave, ripple, fireplace, noise. The motors are simulated too, 28BYJ-48 steppers with trapezoidal ramps, so everything on screen moves at the speed the real lamp would.',
        ],
      },
      {
        heading: 'Sim first, hardware second',
        body: [
          'Right now the lamp is a working simulation, on purpose. The sim is where the hardware decisions get made cheaply: jog feel, 60 versus 110 mm of travel, the shape of the warm-to-cool ramp, whether the patterns still read at real motor speed. All of it gets decided on screen before I commit to parts.',
          'It started as an experiment in the lab on this site. Once the sim had two live views, one shared state and real motor physics, it had outgrown the lab, so it moved up here.',
        ],
      },
      {
        heading: 'Why the controls work this way',
        body: [
          'Jog, not slider. Hold means keep moving; release means stop. And the app draws where each cylinder actually is, not where you told it to go: anything still traveling gets a pulsing rim. I did not want a screen showing a lamp that does not exist yet.',
          'One number per cylinder. Height, brightness and color are locked together on purpose. Dim light is always warm; there is no way to build a low, cold scene, and I consider that a feature. Night mode caps the ceiling at 2700 K, and the cap eases in rather than snapping, the way firmware would fade it.',
          'The motors set the rules. Range clamps travel for everything: set-points, patterns, your fingers. And the patterns run through the same motor model as manual holds, so a fireplace flicker can only ever move as fast as a lead screw turns.',
        ],
      },
      {
        heading: 'What only the build can answer',
        body: [
          'How loud are sixteen steppers in a quiet room? Does real frosted plastic scatter anything like the shader? How low can the LEDs dim before the ember falls apart? Those questions are waiting on hardware, and build photos land here as it comes together.',
        ],
      },
    ],
  },
  {
    title: 'Lab Equipment Portal',
    description:
      'Real-time equipment tracking with QR check-out, connecting a live status board to a physical lab. The project that pivoted my career from hardware to software.',
    meta: '2021 — Full Stack Development',
    category: 'Product & Systems',
    categorySlug: 'product-systems',
    image: '/images/projects/lab-equipment-portal/cover.jpg',
    slug: 'lab-equipment-portal',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'the project that moved me from hardware to software',
    accent: 'accent-1',
    tags: ['Full Stack', 'React', 'Node.js', 'GraphQL'],
    facts: {
      role: 'Designer & Developer, solo',
      year: '2021',
      stack: 'React, Node.js, GraphQL',
      company: 'Pensar Development',
    },
    caseStudy: [
      {
        heading: 'The brief',
        body: [
          'I ran the product-development lab at Pensar Development, a consultancy where engineering teams shared a finite pool of equipment: test gear, tools, benches. There was no formal tracking. In practice, finding an oscilloscope meant posting in a Teams group and hoping whoever had it read the message. I was the person that system failed on, because managing the equipment was my job.',
        ],
      },
      {
        heading: 'Asana before code',
        body: [
          'Before writing any software I bent an existing tool into shape: an Asana board with a task per equipment item, columns for status, borrowers as assignees, calibration documents attached to each task. It worked, and that was the point. The workaround proved what a real system needed: live status per item, a clear owner, and the paperwork attached to the thing itself.',
          'It also showed where a workaround tops out. The board only agreed with the room if everyone did their Asana chores. The fix had to make updating the record part of physically taking the equipment.',
        ],
      },
      {
        heading: 'QR codes, one source of truth',
        body: [
          'So in 2021 I built the portal: every piece of equipment became a record with a live status, free or in use, and got a QR code on the device itself. Scanning it checks the item out or shows its status. The board on screen and the shelf in the lab describe the same reality because updating the record is part of picking the thing up.',
          'A proper reservation system for future bookings stayed on the roadmap and never got built. The core loop, scan, take, return, was the product.',
        ],
      },
      {
        heading: 'Every layer at once',
        body: [
          'This was my first end-to-end full-stack product. My background to that point was electronics, prototyping labs, test fixtures, and factory floors. I chose React, Node.js, and GraphQL partly because I wanted to learn them, which meant every layer was new at once: component state, API design, the database, deployment.',
          'The portal shipped to the whole engineering team, colleagues who would walk over to my desk when something broke. That compressed the feedback loop to hours, and there was no hiding behind a demo.',
        ],
      },
      {
        heading: 'The hinge',
        body: [
          'The portal did its job, but its real output was a career decision. Building it, I noticed the part I could not put down was not the plumbing. It was designing how people interact with a system: what the board shows, what checking something out feels like, where the interface and the physical room have to agree.',
          'I left hardware, did a Master’s in Interaction Design in Barcelona, and became a design engineer. Every AI tool I have built since traces back to this internal tool for a room full of test equipment. It is the hinge of the whole portfolio.',
        ],
      },
    ],
  },
  {
    title: 'Futures Garden',
    description:
      'An EU initiative exploring life in 2040 through conversations with digital souls: LLM-powered archetypes accessed via a physical Orb with NFC-enabled phygital objects.',
    meta: '2025 — Concept & Interaction Design · Futurity Systems',
    category: 'Experiences & Hardware',
    categorySlug: 'experiences',
    image: '/images/projects/futures-garden/cover.jpg',
    slug: 'futures-garden',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'talking to the future through its objects',
    accent: 'accent-2',
    tags: ['LLM', 'NFC', 'Physical Computing', 'EU Commission'],
    facts: {
      role: 'Concept & Interaction Design (team project)',
      year: '2025',
      stack: 'LLM voice agents (ElevenLabs), NFC phygital objects',
      company: 'Futurity Systems · EU initiative',
    },
    caseStudy: [
      {
        heading: 'The brief',
        body: [
          'Futures Garden is an EU initiative about making 2040 discussable. Instead of another foresight report, the idea was an immersive exhibit: you meet the future by talking to characters who already live there, digital souls with their own voices and points of view.',
          'This was a team project at Futurity Systems. My part was the concept stage; the build belongs to my colleagues.',
        ],
      },
      {
        heading: 'Objects as the interface',
        body: [
          'I worked on the shape of the exhibit as a whole and on the thread that ended up defining it: physical artefacts from the future as the interface. Early versions were wearable, backpacks and NFC-tagged objects that talked to your phone. The idea that survived every iteration was the tap: touch a future object and it starts a conversation. No screen, no menu, the tap carries all the meaning a UI would normally spell out.',
        ],
      },
      {
        heading: 'The Orb',
        body: [
          'The piece that resolved the concept came from a teammate: one physical Orb as the voice of the exhibit. The digital souls are LLM-powered archetypes speaking through voice agents built on ElevenLabs, and the NFC-tagged artefacts act as conversation keys. Tap an artefact on the Orb and its soul speaks.',
          'By the time the build started I had moved almost fully onto FAST, so the Orb hardware, the voice-agent implementation, and the final exhibit are the team’s work. The concept of talking to the future through its objects is the part I can honestly claim a share of.',
        ],
      },
      {
        heading: 'What it settled',
        body: [
          'Phygital interfaces live or die on how much meaning one physical gesture can carry. Getting the artefact-tap to feel like addressing a person, not scanning a barcode, was the whole design problem, and it was solved in the concept, before any hardware existed. That lesson, that the interaction model is the product, is the same one that runs through my software work.',
        ],
      },
    ],
  },
  {
    title: 'Immersive Experience Builder',
    description:
      'A framework and visual tool for creating interactive, sensor-driven spatial experiences.',
    meta: '2024 — Framework Design',
    category: 'Experiences & Hardware',
    categorySlug: 'experiences',
    image: '/images/projects/immersive-experience-builder/cover.jpg',
    slug: 'immersive-experience-builder',
    /** The one-liner under this project's name when it's the next case study. */
    teaser: 'a tool for building sensor-driven spaces',
    accent: 'accent-2',
    tags: ['Framework', 'Spatial Computing', 'Sensors', 'Interactive'],
    facts: {
      role: 'Independent project, solo',
      year: '2024',
      stack: 'React visual builder, 100+ component taxonomy',
      company: 'Independent',
    },
    caseStudy: [
      {
        heading: 'The brief',
        body: [
          'Sensor-driven spatial experiences, rooms that notice you and respond, get designed from scratch every time. A motion sensor here, a projector there, some glue code, and none of it transfers to the next project. There was no shared vocabulary for what these experiences are made of, which meant every new one started at zero and non-engineers could not participate in the design at all.',
          'So in 2024 I built one, as an independent project: a framework for describing these experiences as compositions of known parts, and a visual tool for assembling them.',
        ],
      },
      {
        heading: 'A grammar of parts',
        body: [
          'The core of the project is a taxonomy: a database of over 100 catalogued building blocks, the things an interactive space is actually made of. Things that perceive (sensors), things that respond (projectors, speakers, lights, behaviors), and the context they operate in. Instead of treating each installation as bespoke, the framework treats it as a sentence built from a known grammar.',
          'Cataloguing the parts was most of the design work. Once the vocabulary existed, the tool was almost the easy part.',
        ],
      },
      {
        heading: 'Plate, brigade, restaurant',
        body: [
          'The framework organizes everything through a restaurant metaphor: Plate, Brigade, Restaurant, mapping to Perception, Responsiveness, and Context. The Plate is what the guest directly perceives. The Brigade is the machinery that responds behind the scenes. The Restaurant is the whole context the experience lives in.',
          'The point of the metaphor is legibility. A producer or a spatial designer who has never wired a sensor can still reason about an experience in these terms, argue about it, and change it. Naming systems are interface design. This one was chosen so that the people who design experiences and the people who build them could look at the same structure.',
        ],
      },
      {
        heading: 'The visual builder',
        body: [
          'The framework ships with a visual tool, a React app for composing experiences from the component database. You lay out the space, place sensor zones, and wire perception to response. The output is a specification of the experience, not a runnable installation: it describes what to build and how the parts connect, for humans to execute.',
          'Building the tool forced the taxonomy to be honest. Every component that could not be composed cleanly in the interface was a component that was defined wrong, so the database and the builder were designed against each other until both held up.',
        ],
      },
      {
        heading: 'Where it landed',
        body: [
          'The framework is complete as a design tool; no physical installation has run on it. What it settled for me is worth more than a single install: a good component grammar is a design deliverable, not an engineering byproduct, and giving non-engineers a legible model of a technical system changes who gets to design with it. That conviction runs through everything I have built since, including the design systems work at Futurity.',
        ],
      },
    ],
  },
];

// ============================================
// Derived Data
// ============================================
export const caseStudies = {
  'apps-systems': projects.filter((p) => p.categorySlug === 'apps-systems'),
  experiences: projects.filter((p) => p.categorySlug === 'experiences'),
  research: projects.filter((p) => p.categorySlug === 'research'),
};

export const pinnedItems = projects.filter((p) => p.featured);

/**
 * Reading order of the case studies. The homepage index shows the first seven in this order; the
 * next-case-study button on every case study walks the whole list, then comes back to the start.
 * The rest follow the /projects page's order.
 */
export const homeOrder = ['futurescaper', 'domainclaim', 'futurity-engine', 'grid-lamp', 'fast', 'carlton-dev', 'campus-ai'];
export const caseOrder = [...homeOrder, 'lab-equipment-portal', 'futures-garden', 'immersive-experience-builder'];

/** The order of rows inside each category on /projects (the categories keep their own order). */
export const projectsOrder = ['futurity-engine', 'fast', 'carlton-dev', 'futurescaper', 'domainclaim', 'lab-equipment-portal', 'campus-ai', 'grid-lamp', 'futures-garden', 'immersive-experience-builder'];

/** The case study after `slug` in reading order. */
export const nextCase = (slug) => {
  const i = caseOrder.indexOf(slug);
  const next = caseOrder[(i + 1) % caseOrder.length];
  return projects.find((p) => p.slug === next);
};

// ============================================
// Contact Links
// ============================================
export const contactLinks = [
  { label: 'Email', value: 'carlton@carlton.dev', href: 'mailto:carlton@carlton.dev' },
  { label: 'LinkedIn', value: 'linkedin.com/in/carltonl', href: 'https://linkedin.com/in/carltonl' },
  { label: 'GitHub', value: 'github.com/Carlton-L', href: 'https://github.com/Carlton-L' },
  { label: 'CV', value: 'download PDF ↓', href: '/cv/Carlton_Lindsay_Design_Engineer_CV.pdf' },
];

// ============================================
// About Page Content
// ============================================
// Awards, most notable first: the about page lists them in this order (AwardBands).
// `seal` names the SVG in src/assets/awards/. `round: false` marks a badge that is not a round
// seal, which is shown whole. `project` is the case study that shows it (AwardLine).
// Facts only: the name as the awarding site writes it, and the month it was given.
export const awards = [
  {
    short: 'OWDA',
    name: 'Orpetron Web Design Appreciation',
    by: 'Orpetron',
    what: 'carlton.dev',
    date: 'Dec 2026',
    seal: 'orpetron-owda',
    round: true,
    project: 'carlton-dev',
  },
];

export const aboutContent = {
  intro:
    'Designer who deploys. Engineer who dreams. I build what I design.',
  education: [
    {
      degree: "Master's, Interaction Design",
      school: 'Harbour.Space University',
      place: 'Barcelona',
      // dates intentionally omitted — Carlton to confirm years; don't guess
    },
  ],
  bio: [
    'I spent a decade in hardware before I ever shipped a web app: component-level electronics repair, then prototyping labs for medical devices, VR hardware, and consumer electronics, then building out product-design labs at Apple, where I worked on Vision Pro. Hardware taught me that ideas are cheap and prototypes are truth: you find out what works by building it.',
    "A lab-equipment portal I built in React was the hinge: designing how people interact with systems turned out to be the part I couldn't put down. I did a Master's in Interaction Design in Barcelona, then joined Futurity Systems as Design Technologist and Product Lead, where I now build AI research tools: knowledge-graph interfaces, multi-agent pipeline UIs, and the design systems behind them.",
    'The through-line is making AI systems legible. Agent pipelines, research engines, and LLM tools are only trustworthy when people can see what they’re doing and steer them. That’s the problem I keep choosing: the seam where interaction design meets production engineering, and where I work daily with AI coding agents as genuine collaborators in how I build.',
  ],
  experience: [
    { role: 'Design Engineer & Product Lead', company: 'Futurity Systems', dates: 'Feb 2025 — Present' },
    { role: 'Hardware Associate Engineer', company: 'Apple', dates: '2022 — 2023' },
    { role: 'Product Development Lab Manager', company: 'Pensar Development', dates: '2016 — 2022' },
    { role: 'Senior PCB Repair Technician', company: 'FUJIFILM SonoSite', dates: '2015 — 2016' },
    { role: 'Robotics Technician', company: 'Hydromax USA', dates: '2014 — 2015' },
  ],
  skills: [
    'React & TypeScript',
    'AI-Native Interface Design',
    'Data Visualization & Knowledge Graphs',
    'LLM Integration & Multi-Agent UX',
    'Design Systems',
    'AI-Assisted Development (Claude Code, Cursor)',
    'Interaction & Motion Design',
    'Python & FastAPI',
    'Design Research',
    'Rapid Prototyping (Software & Hardware)',
    'Spatial Computing (VR/AR)',
    'Robotics & Electronics',
  ],
};
