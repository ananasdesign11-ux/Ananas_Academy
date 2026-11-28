#!/usr/bin/env python3
"""Split the ORIGINAL single-file Ananas Academy site into css/ + js/ files.

Usage: split_original.py <git-sha-of-original-commit>

Guarantees (verified when this script was written):
  * every inline <script> becomes one js/NN-*.js file at the SAME position, same order
  * every <style> becomes part of css/NN-*.css, same order (the block with a stray brace is isolated)
  * the HTML markup is untouched except for the small, documented edits below
"""
import json, os, re, shutil, subprocess, sys

ORIG_SHA = sys.argv[1]
VER = '20261127'
OUT = os.getcwd()

src = subprocess.run(['git', 'show', f'{ORIG_SHA}:index.html'], capture_output=True, check=True).stdout.decode('utf-8')
keep_rules = open('docs/firestore.rules', encoding='utf-8').read() if os.path.exists('docs/firestore.rules') else None

# ---------------------------------------------------------------- extract
rx = re.compile(r'<(style|script)\b([^>]*)>(.*?)</\1\s*>', re.S | re.I)
segs, pos = [], 0
for m in rx.finditer(src):
    if m.start() > pos:
        segs.append({'t': 'html', 'text': src[pos:m.start()]})
    kind, attrs, body = m.group(1).lower(), m.group(2), m.group(3)
    if kind == 'script' and re.search(r'\bsrc\s*=', attrs):
        segs.append({'t': 'extscript', 'raw': m.group(0)})
    else:
        segs.append({'t': kind, 'attrs': attrs.strip(), 'text': body})
    pos = m.end()
segs.append({'t': 'html', 'text': src[pos:]})
assert sum(1 for s in segs if s['t'] == 'script') == 80, 'unexpected script count'
assert sum(1 for s in segs if s['t'] == 'style') == 94, 'unexpected style count'


def sid(attrs):
    m = re.search(r'id="([^"]+)"', attrs)
    return m.group(1) if m else None


def slug(s):
    return re.sub(r'[^a-zA-Z0-9_-]+', '-', s).strip('-')[:70] or 'anon'


def guess(t):
    m = re.search(r'/\*+\s*([^*\n]{4,60})', t) or re.search(r'//\s*([^\n]{4,60})', t)
    if m:
        return slug(re.sub(r'[=\-_]{2,}', '', m.group(1)))[:40] or 'script'
    m = re.search(r'(?:function|const|let|var)\s+([A-Za-z_$][\w$]{3,})', t)
    return slug(m.group(1)) if m else 'script'


# ---------------------------------------------------------------- wipe old tree (keep .git and .github)
for name in os.listdir(OUT):
    if name in ('.git', '.github'):
        continue
    p = os.path.join(OUT, name)
    shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
for d in ('css', 'js', 'docs'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)

# ---------------------------------------------------------------- CSS (order preserved)
ISOLATE = {'chat-lightbox-profile-over-v4'}      # contains a stray "}" in the original
imports, chunks, cur, cursz = [], [], [], 0


def flush():
    global cur, cursz
    if cur:
        chunks.append(cur)
        cur, cursz = [], 0


for i, x in enumerate(s for s in segs if s['t'] == 'style'):
    txt = x['text']
    imports += re.findall(r'@import\s+url\([^)]*\)\s*;', txt)
    txt = re.sub(r'@import\s+url\([^)]*\)\s*;', '', txt)
    b = sid(x['attrs']) or f'style-{i}'
    if b in ISOLATE:
        flush(); chunks.append([(b, txt)]); continue
    if cursz + len(txt) > 75000:
        flush()
    cur.append((b, txt)); cursz += len(txt)
flush()
css_files = []
for n, ch in enumerate(chunks, 1):
    iso = len(ch) == 1 and ch[0][0] in ISOLATE
    name = f'{n:02d}-' + ('isolated-' + slug(ch[0][0]) if iso else ('base' if n == 1 else slug(ch[0][0]))) + '.css'
    body = (f'/* Ananas Academy — {name}\n   Blocks (original order):\n' + ''.join(f'   - {b}\n' for b, _ in ch) + '*/\n'
            + '\n'.join(f'/* ===== {b} ===== */\n{t.strip()}\n' for b, t in ch))
    open(f'{OUT}/css/{name}', 'w', encoding='utf-8').write(body)
    css_files.append(name)

# ---------------------------------------------------------------- JS (one file per block) + HTML
parts, css_placed, jsn = [], False, 0
IMPORT_URL = re.compile(r"url\(['\"]?([^'\")]+)")
for x in segs:
    t = x['t']
    if t == 'html':
        parts.append(x['text'])
    elif t == 'extscript':
        parts.append(x['raw'])
    elif t == 'style':
        if not css_placed:
            css_placed = True
            fonts = ''.join('<link rel="stylesheet" href="%s">\n' % IMPORT_URL.search(m).group(1) for m in imports)
            links = ''.join(f'<link rel="stylesheet" href="css/{f}?v={VER}">\n' for f in css_files)
            parts.append('<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' + fonts + links)
    elif t == 'script':
        jsn += 1
        b = sid(x['attrs'])
        name = f'{jsn:02d}-{slug(b) if b else guess(x["text"])}.js'
        open(f'{OUT}/js/{name}', 'w', encoding='utf-8').write(x['text'].strip('\n') + '\n')
        idattr = ' id="%s"' % b if b else ''
        parts.append('<script%s src="js/%s?v=%s"></script>' % (idattr, name, VER))
html = ''.join(parts)


def sub1(old, new):
    global html
    assert html.count(old) == 1, old[:60]
    html = html.replace(old, new)


# safe head improvements
sub1('<title>Ananas Academy | أناناس أكاديمي</title>',
     '<title>Ananas Academy | أناناس أكاديمي</title>\n    <meta name="description" content="أناناس أكاديمي — منصة تعليمية لدورات التصميم: حصص فيديو، اختبارات، واجبات، ملفات ودردشة لكل دورة.">\n    <meta name="theme-color" content="#0a0a0a">\n    <meta property="og:title" content="Ananas Academy | أناناس أكاديمي">\n    <meta property="og:description" content="منصة تعليمية لدورات التصميم: حصص فيديو، اختبارات، واجبات، ملفات ودردشة لكل دورة.">\n    <meta property="og:image" content="https://i.postimg.cc/q7Frnj7k/image.png">\n    <meta property="og:type" content="website">\n    <link rel="preconnect" href="https://www.gstatic.com" crossorigin>\n    <link rel="preconnect" href="https://unpkg.com" crossorigin>\n    <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossorigin>')
sub1('<a href="#coursesPage" class="nav-btn active" id="coursesNavBtn">', '<a href="#coursesPage" class="nav-btn active" id="coursesNavBtn" aria-label="الدورات" title="الدورات">')
sub1('<button class="nav-btn" id="themeToggle">', '<button class="nav-btn" id="themeToggle" type="button" aria-label="تبديل المظهر" title="تبديل المظهر">')
k = html.rfind('</body>')
assert k > 0
html = html[:k] + '<script id="aa-fixes" src="js/zz-fixes.js?v=%s"></script>\n' % VER + html[k:]
open(f'{OUT}/index.html', 'w', encoding='utf-8').write(html)

# ---------------------------------------------------------------- verified one-line fixes inside the copied scripts
import glob


def patch(old, new):
    hits = [f for f in glob.glob(f'{OUT}/js/*.js') if old in open(f, encoding='utf-8').read()]
    assert len(hits) == 1, (old[:50], hits)
    s = open(hits[0], encoding='utf-8').read()
    assert s.count(old) == 1
    open(hits[0], 'w', encoding='utf-8').write(s.replace(old, new))


patch("---------- */nsetInterval;\n", "---------- */\n")
patch("window.getEffectiveProfileData=oldGetEffective||getActiveCatalog;", "if(typeof oldGetEffective==='function')window.getEffectiveProfileData=oldGetEffective;")

open(f'{OUT}/js/zz-fixes.js', 'w', encoding='utf-8').write('''/* Ananas Academy — verified fixes (loaded last, never changes existing behavior otherwise)
   1) clearCourseForm(): the "x" button of the Add/Edit Course modal calls this function,
      but it was never defined anywhere in the original (ReferenceError + stale edit state). */
(function () {
  'use strict';
  if (typeof window.clearCourseForm === 'function') return;
  window.clearCourseForm = function clearCourseForm() {
    try { editingCourseId = null; } catch (e) { /* editingCourseId is a global let in the original */ }
    ['addCourseTitleAr', 'addCourseTitleEn', 'addCourseDescAr', 'addCourseDescEn', 'addCoursePrice', 'addCourseImg'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.value = '';
    });
  };
})();
''')

open(f'{OUT}/.nojekyll', 'w').write('\n')
if keep_rules:
    open(f'{OUT}/docs/firestore.rules', 'w', encoding='utf-8').write(keep_rules)

open(f'{OUT}/README.md', 'w', encoding='utf-8').write('''# Ananas Academy | أناناس أكاديمي

نفس الموقع الأصلي بنفس الهيكلة والصفحات والخصائص تماماً، لكن بعد فصله من ملف واحد (1.7MB) إلى ملفات منظمة.

## الهيكل
```
index.html          الهيكل (نفس HTML الأصلي حرفياً + meta + روابط الملفات)
css/                8 ملفات = كل كتل <style> الأصلية بنفس الترتيب
js/01..80-*.js      كل كتلة <script> أصلية في ملف مستقل، بنفس الترتيب ونفس المكان
js/zz-fixes.js      إصلاحات موثّقة تُحمّل أخيراً
docs/firestore.rules  قواعد أمان مقترحة (غير مفعّلة، راجعها قبل التطبيق)
```
**ترتيب الملفات مهم**: الأصل مبني على سكربتات متتابعة يعدّل كل منها ما قبله، فلا تغيّر ترتيب الوسوم في index.html.

## الإصلاحات
1. زر إغلاق نافذة «إضافة دورة» كان يستدعي `clearCourseForm()` غير المعرّفة إطلاقاً → أُضيفت في `js/zz-fixes.js`.
2. `22-final-v9-...js`: كان فيه `nsetInterval;` (خطأ إملائي) يوقف باقي السكربت → حُذف.
3. `11-...-LAST.js`: آخر سطر يستدعي دالة `getActiveCatalog` من خارج نطاقها → أصبح مشروطاً.
4. CSS: كتلة `chat-lightbox-profile-over-v4` فيها قوس زائد، عُزلت في `css/03-isolated-*.css` للحفاظ على السلوك.
5. تحسينات آمنة: meta وصف/OG، preconnect للـ CDN، aria-label لأزرار التنقل، تحميل الخطوط عبر <link>.

## أخطاء معروفة في الأصل لم تُغيّر (تغيّر السلوك)
- `chat is not defined` في `setChatBackground` (خلفية دردشة الطالب).
- `openChatLockV12 is not defined` (آخر سطر في كتلة قفل الدردشة V12 خارج نطاق الدالة).
- `wrapped is not defined` في كتلة تفاصيل الاشتراك (`window.__codeDetail`).

## الرجوع للنسخة القديمة
كل نسخة سابقة محفوظة في تاريخ git (Commits).
''')
print('built:', len(css_files), 'css files,', jsn, 'js files')
