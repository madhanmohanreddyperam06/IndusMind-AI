import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

export type InfoPageKind =
  | 'about'
  | 'terms'
  | 'privacy'
  | 'anti-discrimination';

interface InfoSection {
  heading: string;
  body: string;
}

interface InfoContent {
  title: string;
  summary: string;
  updated: string;
  sections: InfoSection[];
}

const INFO_CONTENT: Record<InfoPageKind, InfoContent> = {
  about: {
    title: 'About us',
    summary:
      'IndusMind AI is an industrial knowledge intelligence platform that turns scattered technical documents into connected, searchable, and role-governed operational knowledge.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Our mission',
        body: 'Engineering teams maintain critical knowledge across manuals, inspection logs, SOPs, and compliance records. IndusMind AI brings those records into one structured workspace so teams can verify facts quickly and act with confidence.',
      },
      {
        heading: 'How the platform works',
        body: 'Uploaded documents are parsed, normalized, and analyzed for industrial entities and relationships. Content is indexed for hybrid vector and keyword search, connected in a knowledge graph, and queried through a citation-grounded AI assistant.',
      },
      {
        heading: 'Governed collaboration',
        body: 'Every capability operates under role-based access control (RBAC) across six workspace roles—Super Administrator, Administrator, Knowledge Manager, Analyst, Contributor, and Viewer—with auditable actions for accountability.',
      },
    ],
  },
  terms: {
    title: 'Terms & conditions',
    summary:
      'These terms outline the expected use of the IndusMind AI workspace and its document intelligence, search, knowledge graph, and AI assistant features.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Workspace accounts and access',
        body: 'Users must access the platform only with authorized accounts and assigned role permissions. You are responsible for maintaining the confidentiality of your credentials and notifying your workspace administrator of any suspected unauthorized access.',
      },
      {
        heading: 'Acceptable use',
        body: 'Use IndusMind AI solely for lawful engineering, operational, compliance, and knowledge-management activities. Attempting to bypass access controls, disrupt services, or upload malicious files is prohibited.',
      },
      {
        heading: 'AI-assisted outputs',
        body: 'Search results, extracted entities, and AI assistant responses are generated to support operational review. Always verify safety-critical, maintenance, and regulatory decisions against source documents and approved engineering procedures.',
      },
    ],
  },
  privacy: {
    title: 'Privacy policy',
    summary:
      'IndusMind AI processes account and document data strictly to operate workspace authentication, knowledge extraction, search, and audit capabilities.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Information processed',
        body: 'The platform stores account profile information (name, email, hashed password, and assigned roles), uploaded documents and derived indexes (extracted entities, relationships, and embeddings), and authorization audit logs.',
      },
      {
        heading: 'Access and security controls',
        body: 'Passwords are stored as cryptographic hashes, sessions use signed tokens, and API routes enforce granular role and permission checks. Access to uploaded documents and administrative records is restricted to authorized workspace roles.',
      },
      {
        heading: 'Data governance',
        body: 'Workspace administrators control user lifecycle, role assignments, and document retention within the deployment environment. When external LLM providers are enabled, query context is transmitted according to the configured provider settings.',
      },
    ],
  },
  'anti-discrimination': {
    title: 'Anti-discrimination Policy',
    summary:
      'IndusMind AI is committed to an inclusive, respectful, and equitable environment for every user and team collaborating inside the workspace.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Equal treatment',
        body: 'We do not tolerate discrimination, harassment, or exclusion based on race, ethnicity, nationality, religion, gender, gender identity, sexual orientation, age, disability, marital status, or any other protected characteristic.',
      },
      {
        heading: 'Fair workspace access',
        body: 'Role assignments, document contributions, curation reviews, and audit evaluations must be based strictly on operational responsibilities, safety requirements, and objective competence.',
      },
      {
        heading: 'Reporting concerns',
        body: 'If you witness or experience discriminatory behavior or misuse of the platform, report it to your workspace administrator or Super Administrator so it can be reviewed promptly and fairly.',
      },
    ],
  },
};

const POLICY_NAV: Array<{ kind: InfoPageKind; label: string; path: string }> = [
  { kind: 'about', label: 'About us', path: '/about' },
  { kind: 'terms', label: 'Terms & conditions', path: '/terms' },
  { kind: 'privacy', label: 'Privacy policy', path: '/privacy' },
  {
    kind: 'anti-discrimination',
    label: 'Anti-discrimination Policy',
    path: '/anti-discrimination',
  },
];

function InfoPage({ kind }: { kind: InfoPageKind }) {
  const content = INFO_CONTENT[kind];

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [kind]);

  return (
    <div className="min-h-screen bg-white text-gray-900 flex flex-col">
      <nav className="sticky top-0 z-40 bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-[1340px] mx-auto px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link
            to="/"
            className="group flex items-center space-x-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white rounded-md"
          >
            <BrandLogo className="w-8 h-8 text-gray-900 dark:text-white shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <span className="text-2xl font-semibold text-gray-900 tracking-tight">
              IndusMind AI
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors focus:outline-none focus-visible:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        </div>
      </nav>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 lg:px-8 py-14 lg:py-20">
        <p className="text-xs font-medium uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-3">
          Platform Information · Updated {content.updated}
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mb-4">
          {content.title}
        </h1>
        <p className="text-base sm:text-lg text-gray-600 leading-relaxed mb-12 max-w-3xl">
          {content.summary}
        </p>

        <div className="space-y-10 border-t border-gray-200 pt-10">
          {content.sections.map((section) => (
            <section key={section.heading} className="space-y-2.5">
              <h2 className="text-lg font-semibold text-gray-900 tracking-tight">
                {section.heading}
              </h2>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <nav
          aria-label="Platform information pages"
          className="mt-14 pt-8 border-t border-gray-200 flex flex-wrap gap-3"
        >
          {POLICY_NAV.map((item) => {
            const active = item.kind === kind;
            return (
              <Link
                key={item.kind}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-black dark:border-white'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-gray-900 hover:text-gray-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </main>

      <footer className="bg-gray-100 border-t border-gray-200">
        <div className="max-w-[1340px] mx-auto px-6 lg:px-8 py-6 text-xs text-gray-500">
          &copy; Copyright 2026 IndusMind AI. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

export default InfoPage;
