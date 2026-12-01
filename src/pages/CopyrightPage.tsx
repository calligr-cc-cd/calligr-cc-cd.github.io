import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

export function CopyrightPage() {
  const [sampleAuthor, setSampleAuthor] = useState('[Author Name]');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-violet-800">
            <ShieldCheck className="w-4 h-4" />
            <span>Intellectual Property &amp; Licensing</span>
          </div>
          <h1 className="text-4xl font-semibold text-zinc-950">
            Copyright &amp; All Rights Reserved
          </h1>
        </div>

        <div className="w-full sm:w-64 space-y-1">
          <label className="block text-xs font-medium text-zinc-500">
            Preview Notice for Author
          </label>
          <input
            type="text"
            value={sampleAuthor}
            onChange={(e) => setSampleAuthor(e.target.value)}
            placeholder="[Author Name]"
            className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg"
          />
        </div>
      </div>

      <article className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-12 space-y-8 text-zinc-800 leading-relaxed">
        <header className="space-y-2 border-b border-stone-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-900">
            CALLIGR
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-zinc-950">
            COPYRIGHT &amp; ALL RIGHTS RESERVED NOTICE
          </h2>
          <p className="text-base font-semibold text-zinc-950">
            © 2026 {sampleAuthor.trim() || '[Author Name]'}. All Rights Reserved.
          </p>
        </header>

        <section className="space-y-4">
          <p>
            This literary work, including its title, text, chapters, characters, plot, illustrations, images, cover artwork, and other original creative elements, is the exclusive intellectual property of its respective author or copyright owner.
          </p>
          <p className="font-medium text-zinc-950">
            No person, organization, website, platform, or third party may, without prior written authorization from the copyright owner:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-sm sm:text-base text-zinc-700">
            <li>Copy, reproduce, duplicate, or photocopy any part of this story.</li>
            <li>
              Download, redistribute, publish, or republish this work on any website, platform, or social media.
            </li>
            <li>
              Upload, share, forward, or transmit this work through any digital or physical medium.
            </li>
            <li>
              Modify, edit, rewrite, translate, adapt, or create derivative works based on this story.
            </li>
            <li>
              Copy, reproduce, or reuse its cover art, illustrations, characters, or other original images.
            </li>
            <li>Claim authorship or ownership of this work.</li>
            <li>
              Sell, resell, sublicense, or commercially exploit this work without authorization.
            </li>
            <li>
              Remove, alter, or conceal copyright notices, author credits, or ownership information.
            </li>
            <li>
              Distribute screenshots, recordings, or substantial excerpts of this work without permission.
            </li>
          </ul>
        </section>

        <section className="space-y-2 pt-4 border-t border-stone-200">
          <h3 className="text-lg font-semibold text-zinc-950">AUTHOR OWNERSHIP</h3>
          <p>
            All copyright and intellectual property rights remain with the original author or the lawful copyright owner unless expressly transferred through a separate written agreement.
          </p>
          <p>
            Purchasing or accessing this story does not automatically transfer copyright ownership or grant permission to reproduce, redistribute, modify, or republish it.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-stone-200">
          <h3 className="text-lg font-semibold text-zinc-950">
            PERMISSION &amp; ENFORCEMENT
          </h3>
          <p>
            Any use beyond the permissions expressly granted by the copyright owner requires prior written authorization.
          </p>
          <p>
            Unauthorized use may result in copyright infringement claims and other legal remedies available under applicable law.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-stone-200">
          <h3 className="text-lg font-semibold text-zinc-950">PLATFORM NOTICE</h3>
          <p>
            CALLIGR provides a publishing and marketplace platform for authors. Copyright ownership belongs to the respective author or lawful rights holder, not automatically to CALLIGR.
          </p>
          <p>Published and protected through CALLIGR.</p>
          <p className="font-semibold text-zinc-950 pt-2">
            © 2026 CALLIGR. All Rights Reserved.
          </p>
        </section>

        <footer className="pt-4 border-t border-stone-200 text-xs text-zinc-500 flex flex-wrap items-center justify-between gap-2">
          <span>Rights &amp; DMCA Contact: support-calligr@v.cd</span>
          <span className="font-mono">Calligr.cc.cd</span>
        </footer>
      </article>
    </div>
  );
}
