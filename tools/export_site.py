"""Export the Rankini launch site (Symfony dev server) to static files for rankiniapp.github.io.

Usage: run the app (php -S 127.0.0.1:8088 -t public public/router.php in Rankini/app), then from this repo:
  python3 tools/export_site.py . ../Rankini/app/public
Pages are fetched with Host rankiniapp.github.io so canonical/og/sitemap URLs point at the demo.
"""
import json, os, urllib.error, re, shutil, sys, urllib.request

SRV = 'http://127.0.0.1:8088'
HOST = 'rankiniapp.github.io'
OUT, PUB = sys.argv[1], sys.argv[2]

DEMO_FOOT = ('<script>(function(){var c=document.getElementById("cookie");if(!c)return;'
             'if(document.cookie.indexOf("rk-cookie=1")>-1){c.remove();return}'
             'c.addEventListener("submit",function(){document.cookie="rk-cookie=1;path=/;max-age=31536000;samesite=lax"})})();</script>\n')


def get(path):
    req = urllib.request.Request(SRV + path, headers={'Host': HOST})
    with urllib.request.urlopen(req) as r:
        return r.read()


def fix_urls(text):
    return text.replace('http://' + HOST, 'https://' + HOST)


assets, seen, missing, written = set(), set(), [], {}


def collect(text):
    for a in re.findall(r'/assets/[A-Za-z0-9_./@-]+\.(?:js|css|map|woff2?|svg|png|json)', text):
        assets.add(a)


# The app's sitemap lists every public page.
PAGES = [re.sub(r'^https?://[^/]+', '', u) or '/' for u in re.findall(r'<loc>(.*?)</loc>', get('/sitemap.xml').decode())]

for page in PAGES:
    html = fix_urls(get(page).decode())
    html = re.sub(r'<!-- START of Symfony Web Debug Toolbar -->.*?<!-- END of Symfony Web Debug Toolbar -->\s*', '', html, flags=re.S)  # the dev toolbar
    html = re.sub(r'\s*<link[^>]*/_wdt/[^>]*>', '', html)
    html = html.replace('</body>', DEMO_FOOT + '</body>', 1)
    assert '_wdt' not in html and 'sfwdt' not in html and 'nonce="' not in html and '127.0.0.1' not in html, page
    collect(html)
    dest = os.path.join(OUT, 'index.html' if page == '/' else page.strip('/') + '.html')
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, 'w').write(html)
    written[page] = html

# GitHub Pages sends /routes to /routes/ when a routes/ folder exists, so such pages also get folder/index.html.
for page, html in written.items():
    if page != '/' and os.path.isdir(os.path.join(OUT, page.strip('/'))):
        open(os.path.join(OUT, page.strip('/'), 'index.html'), 'w').write(html)

while assets - seen:
    a = sorted(assets - seen)[0]
    seen.add(a)
    try:
        data = get(a)
    except urllib.error.HTTPError:  # importmap keys such as /assets/theme.js are names, not files
        missing.append(a)
        continue
    if a.endswith(('.js', '.css', '.json')):
        collect(data.decode(errors='ignore'))
    dest = os.path.join(OUT, a.lstrip('/'))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, 'wb').write(data)

for extra in ['/sitemap.xml', '/robots.txt']:
    open(os.path.join(OUT, extra.lstrip('/')), 'w').write(fix_urls(get(extra).decode()))

for d in ['photos', 'brand']:
    shutil.copytree(os.path.join(PUB, d), os.path.join(OUT, d), dirs_exist_ok=True)

print(len(PAGES), 'pages,', len(seen) - len(missing), 'assets; not files:', missing)
