import { ShieldCheck } from 'lucide-react';
import type { PageRoute } from '../types/publishing';

interface LegalPageProps {
  mode: 'privacy' | 'terms';
  onNavigate: (route: PageRoute) => void;
}

export function LegalPage({ mode, onNavigate }: LegalPageProps) {
  const isPrivacy = mode === 'privacy';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <header className="space-y-2 border-b border-stone-200 pb-6">
        <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-violet-800">
          <ShieldCheck className="w-4 h-4" />
          <span>Calligr · calligr.cc.cd</span>
        </div>
        <h1 className="text-4xl font-semibold text-zinc-950">
          {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
        </h1>
        <p className="text-sm text-zinc-600">
          Write it. Publish it. Own it. Trade it. · Effective 2026
        </p>
      </header>

      {isPrivacy ? (
        <article className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 space-y-6 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-zinc-950">1. Information We Collect</h2>
            <p>
              Public downloads on <strong>calligr.cc.cd</strong> do not require an account or personal information. When you choose to sign in via Google or GitHub OAuth to publish manuscripts, lock paid editions, or manage your <code className="font-mono text-xs">/username</code> creator profile, Calligr only accesses your basic public profile name, email address, and profile avatar.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-zinc-950">2. How We Use Your Data</h2>
            <p>
              Your authentication details are stored in an HTTP-only signed session cookie solely to verify authorship, display your public <code className="font-mono text-xs">/username</code> library, and deliver Unlock Key PDFs for paid manuscripts. Calligr never sells personal data to third parties.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-zinc-950">3. Encrypted Works &amp; Key Privacy</h2>
            <p>
              Paid books uploaded to <code className="font-mono text-xs">/files/paid</code> or packaged as <code className="font-mono text-xs">.pbfo</code> / <code className="font-mono text-xs">.pbfc</code> containers are encrypted using random 256-bit AES-GCM keys. Decryption keys are only released after ownership or purchase verification.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-zinc-950">4. Contact</h2>
            <p>
              For privacy inquiries or data deletion requests, contact{' '}
              <a
                href="mailto:support-calligr@v.cd"
                className="font-medium text-violet-900 hover:underline"
              >
                support-calligr@v.cd
              </a>
              .
            </p>
          </section>
        </article>
      ) : (
        <article className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 space-y-6 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-zinc-950">1. Platform Usage</h2>
            <p>
              <strong>Calligr</strong> (<code className="font-mono text-xs">calligr.cc.cd</code>) provides a publishing, hosting, previewing, and marketplace platform for authors and readers. By uploading or downloading literary works, you agree to respect each work&apos;s designated license and access tier.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-zinc-950">2. Author Ownership &amp; Paid Works</h2>
            <p>
              Authors retain full intellectual property ownership of their original works. Paid works hosted on Calligr are protected under the{' '}
              <button
                type="button"
                onClick={() => onNavigate('copyright')}
                className="font-medium text-violet-900 hover:underline cursor-pointer"
              >
                CALLIGR Copyright &amp; All Rights Reserved Notice
              </button>
              , and may not be redistributed, copied, or resold without written permission.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-zinc-950">3. Accounts &amp; Enforcement</h2>
            <p>
              Authors publishing content must own or hold publishing rights for uploaded files. Calligr reserves the right to remove infringing material upon lawful notice sent to{' '}
              <a
                href="mailto:support-calligr@v.cd"
                className="font-medium text-violet-900 hover:underline"
              >
                support-calligr@v.cd
              </a>
              .
            </p>
          </section>
        </article>
      )}
    </div>
  );
}
