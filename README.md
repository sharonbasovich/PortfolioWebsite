# Sharon Basovich's portfolio

This repository deploys three Vercel projects from `main`. The two clean sites share one HTML template, styles, scripts, and assets. Their resume downloads and dates are specific to each version. Both include Abstract, and `sharonb` also lists Eigenvale.

| Version | Live URL | Vercel project | Root Directory | Output Directory | Resume variant |
| --- | --- | --- | --- | --- | --- |
| Clean | https://sharonbasovich.vercel.app/ | `portfolio-website` | Repository root | `dist` | `sharonbasovich` (default) |
| Clean, current resume | https://sharonb.vercel.app/ | `sharonb` | Repository root | `dist` | `sharonb` |
| Creative | https://basovichsharon.vercel.app/ | `basovichsharon` | `dist/startup` | `.` | Separate startup resume |

Each project uses the `vercel.json` in its own root. The clean projects run the dependency-free `node tools/select-resume.mjs` build step, which generates `dist/index.html`, `dist/Sharon_Basovich_Resume.pdf`, and its `dist/resume.pdf` compatibility alias. All remaining static files come from the same `dist/` source and are unchanged by the selector.

Edit common clean-site markup in `templates/clean-index.html`, rather than the generated `dist/index.html`. Enclose the Eigenvale entry in exactly one ordered `<!-- eigenvale:start -->` / `<!-- eigenvale:end -->` comment pair. The selector validates the pair before writing output, removes that block for `sharonbasovich`, retains it for `sharonb`, and strips the marker comments from both generated versions. All other template markup is preserved exactly; the template itself is never modified during selection.

For dates that differ between the clean portfolios, wrap the relevant lines in `<!-- variant:sharonbasovich -->` and `<!-- /variant:sharonbasovich -->` or the equivalent `sharonb` pair. Put each comment on its own line. The selector keeps the matching block and strips the comments.

Set `PORTFOLIO_RESUME_VARIANT=sharonb` on the `sharonb` Vercel project for Production and Preview environments. Development may use the same value. The existing `portfolio-website` project defaults to `sharonbasovich`; it may also set that value explicitly. Unknown or empty values fail the build instead of silently choosing a resume. Selection is project-based, so generated deployment and branch-preview URLs serve the same variant as their project without hostname matching.

The selector reads `resumes/Sharon_Basovich_Resume.pdf` for `sharonbasovich` and `resumes/Sharon_Basovich_Resume_Current.pdf` for `sharonb`. Replace the appropriate approved source when refreshing a resume. Keep the two source files distinct. A build reads the selected PDF once and writes identical bytes to both public download paths.

## Creative portfolio

[basovichsharon.vercel.app](https://basovichsharon.vercel.app/) serves the export in `dist/startup` as its own site root. The editable Next.js app is in `creative-site`. The rolling scene, opening, work, project gallery and contact styling are in `src/components/canvas/showpiece` and `src/components/studio`. The homepage coordinates their scroll positions in `src/pages/index.page.jsx`.

From `creative-site`, install dependencies and run `npm run dev` to preview. To publish the static build, set `PORTFOLIO_STATIC_EXPORT=1` in the environment, run `npm run build`, then run `node ../tools/update-creative-export.mjs out`. Review the exported files with `python -m http.server 8790 --bind 127.0.0.1 --directory ../dist/startup`.

Keep the creative resume at `dist/startup/Basovich_Sharon_Resume.pdf` identical to the compatibility URL `resume.pdf`. Both are independent of the clean-site selector. Existing deep links and older assets are retained. See the [Giatsidis license](creative-site/LICENSE), the font notices under `creative-site/public/fonts` and the particle notice in `creative-site/public/sharon`.
