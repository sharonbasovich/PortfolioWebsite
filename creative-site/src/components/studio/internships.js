export const internships = [
  {
    id: 'abstract',
    name: 'Abstract',
    date: 'Fall 2026',
    role: 'Inference Engineering',
    location: 'San Francisco, CA (Remote)',
    summary: 'I’m building cloud-agnostic GPU provisioning and autoscaling at Abstract (HF0 S26).',
    detail: 'I’m also working on faster vLLM container deployments.',
    tools: 'vLLM · GPU Infrastructure · Autoscaling',
  },
  {
    id: 'rbc',
    name: 'RBC',
    date: 'Summer 2026',
    role: 'Software Engineering',
    location: 'Toronto, Ontario',
    summary: 'I built an engineering intelligence platform used across 200+ banking applications and 1,200 repositories.',
    detail:
      'GraphQL and REST pipelines brought SonarQube, DAST, GitHub, and Snyk data into MongoDB. A modular React dashboard in an Nx monorepo gave service owners one view of service health and vulnerabilities.',
    metrics: [
      { value: '12,000+', label: 'hours saved annually' },
      { value: '1,200', label: 'repositories covered' },
    ],
    tools: 'React · Nx · MongoDB · Vitest · Playwright',
  },
  {
    id: 'magna',
    name: 'Magna International',
    date: 'Summer 2024',
    role: 'Software Automation Engineering',
    location: 'Newmarket, Ontario',
    summary: 'I automated geometry, force, and leverage analysis for automotive safety reports.',
    detail:
      'I wrote VBA, Excel, and CATIA V5 tools and streamlined ingestion of 100+ materials records and 78 engineering drawings into Siemens Teamcenter. In the validation lab, I soldered wiring harness prototypes and tested hood latch system failures.',
    metrics: [
      { value: '50+', label: 'manual hours automated' },
      { value: '78', label: 'engineering drawings' },
    ],
    tools: 'VBA · Excel · CATIA V5 · Siemens Teamcenter',
  },
];
