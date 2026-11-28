"""Assemble dist-web into one self-contained HTML page (for web hosting as a claude.ai Artifact)."""
import glob, re, sys
css = open(glob.glob('dist-web/assets/*.css')[0]).read()
js = open(glob.glob('dist-web/assets/*.js')[0]).read()
print('</script hits:', js.lower().count('</script'), ' <!-- hits:', js.count('<!--'), ' <script hits:', js.lower().count('<script'), file=sys.stderr)
js = re.sub(r'</(script)', r'<\\/\1', js, flags=re.I).replace('<!--', '\\x3C!--')
# The SDK contains a literal U+FFFD in strings/regexes; write it as its JS escape instead.
js = js.replace('\ufffd', '\\uFFFD')
page = f'''<title>خطوة</title>
<meta name="theme-color" content="#f6f4ef">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap">
<style>
{css}
/* Web page: a deliberately single calm light theme (predictable look for autistic students). */
:root {{ color-scheme: light; --safe-top: 0px; }}
html, body {{ background: var(--bg); color: var(--ink); }}
body::before {{ content: ""; position: fixed; inset: 0 0 auto; height: env(safe-area-inset-top, 0px); z-index: 10; background: var(--bg); }}
.topbar {{ top: env(safe-area-inset-top, 0px); }}
.welcome {{ min-height: auto; }}
.toast {{ top: calc(12px + env(safe-area-inset-top, 0px)); }}
</style>
<div id="root"></div>
<script type="module">
{js}
</script>
'''
open('web/index.html', 'w').write(page)
print('web/index.html', len(page)//1024, 'KB', file=sys.stderr)
