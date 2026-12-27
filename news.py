"""NEWS generator. Publication dates come from successful Pages deployments, never commits."""
from __future__ import annotations
import argparse, copy, hashlib, html, json, os, re, subprocess, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parent
JST = timezone(timedelta(hours=9))
# Keep historical category IDs and source filenames for publication records.
CATEGORY_TITLES = json.loads((ROOT / 'category-titles.json').read_text())
DISPLAY_CATEGORIES = {category.upper(): titles['en'] for category, titles in CATEGORY_TITLES.items()}
DISPLAY_CATEGORIES.update({'APPAREL': 'APPAREL', 'YOUTUBE': 'YouTube', 'WEBSITE': 'NEWS'})
WORK_ADDITIONS = {'SNAP', 'ARTWORKS', 'DESIGN', 'APPAREL', 'ARCHITECTURE',
                  'SPACE', 'CINEMATIC', 'ANIMATION', 'STORYBOOKS'}
PAGE_SIZE = 10
MAX_PAGES = 5
LOGO = './xen-header-logo.png'
CATEGORIES = ('SNAP', 'ARTWORKS', 'DESIGN', 'APPAREL', 'ARCHITECTURE', 'SPACE', 'SOUND', 'CINEMATIC', 'ANIMATION', 'STORYBOOKS', 'YOUTUBE', 'WEBSITE', 'VIDEO', 'MUSIC', 'EVENT', 'NEWS', 'PLACES')
RELEASE_CATEGORIES = ('SOUND', 'CINEMATIC', 'ANIMATION', 'YOUTUBE', 'MUSIC', 'VIDEO')
AUTO = ('SNAP', 'ARTWORKS')
PIN_ID = 'website-renewal-20261020'
PIN = {'id': PIN_ID, 'date': '2026-10-20', 'category': 'WEBSITE', 'title': 'ホームページリニューアル', 'body': 'XEN CSJ公式サイトをリニューアルしました。各クリエイティブ領域の作品やサービスをより見やすく整理し、デザインやアニメーション、操作性を刷新しました。', 'url': 'https://xencsj.github.io/portfolio/'}

def read(name): return json.loads((ROOT / name).read_text())
def write(name, value):
    (ROOT / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
def git(*args): return subprocess.check_output(['git', *args], cwd=ROOT).decode()
def jst_date(value):
    dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if dt.tzinfo is None: raise ValueError('Publication timestamp needs timezone')
    return dt.astimezone(JST).date().isoformat()
def safe_url(value):
    return value == PIN['url'] or bool(re.fullmatch(r'\./[a-z0-9-]+\.html(?:#[a-zA-Z0-9_-]+)?', value)) or bool(re.fullmatch(r'https://youtu\.be/[A-Za-z0-9_-]{11}', value))
def validate_pin(pin):
    if pin != PIN: raise ValueError('Fixed renewal article changed; restore news-pinned.json')

def group_id(event):
    if event.get('article'):
        return event['id']
    return f"news-{event['date']}-{event['category'].lower()}"

def groups(events, today=None):
    today = today or datetime.now(JST).date().isoformat()
    grouped, seen = {}, set()
    # First verified publication owns an ID, even if reintroduced later.
    for e in sorted(events, key=lambda e: (e['date'], e.get('publishedAt', ''), e['id'])):
        if e['id'] == PIN_ID or e.get('pinned'): raise ValueError('Fixed article belongs only in news-pinned.json')
        date = e['date']
        if datetime.strptime(date, '%Y-%m-%d').date().isoformat() != date: raise ValueError('Invalid date')
        url = e.get('url', '')
        external = e.get('article') and re.fullmatch(r'https://[^\s]+', url) and urlsplit(url).hostname
        if e['category'] not in CATEGORIES or (url and not (safe_url(url) or external)) or not e.get('evidence'):
            raise ValueError('Invalid NEWS record')
        if e.get('publishedAt') and jst_date(e['publishedAt']) != date: raise ValueError('Date must be JST')
        if date > today: continue
        ids = set(e.get('contentIds', []))
        if not ids: raise ValueError('Use stable content IDs, even when count is unknown')
        fresh = {i for i in ids if (e['category'], i) not in seen}
        seen.update((e['category'], i) for i in ids)
        if not fresh: continue
        key = group_id(e)
        g = grouped.setdefault(key, {'id': key, 'date': date, 'category': e['category'], 'publishedAt': '', 'url': url, 'contentIds': set(), 'events': [], 'countKnown': True})
        g['contentIds'].update(fresh)
        g['events'].append(e)
        if e.get('thumbnail') and not g.get('thumbnail'):
            g['thumbnail'] = e['thumbnail']
        g['countKnown'] = g['countKnown'] and e.get('countKnown', True)
        g['publishedAt'] = max(g['publishedAt'], e.get('publishedAt', ''))
        if len(g['events']) > 1:
            if e['category'] == 'YOUTUBE': g['url'] = './creator.html#latest-videos'
            elif (ROOT / (e['category'].lower() + '.html')).is_file(): g['url'] = './' + e['category'].lower() + '.html'
            elif g['url'] != url: g['url'] = ''
    result = []
    nouns = {'SNAP': ('写真', '枚'), 'ARTWORKS': ('アートワーク', '作品'), 'CINEMATIC': ('映像作品', '本'), 'SOUND': ('音楽作品', '作品'), 'YOUTUBE': ('動画', '本'), 'DESIGN': ('デザイン作品', '点'), 'PLACES': ('おでかけガイド', '件')}
    for g in grouped.values():
        g['count'] = len(g['contentIds']) if g['countKnown'] else None
        g['contentIds'] = sorted(g['contentIds'])
        entries = g.pop('events')
        noun, unit = nouns.get(g['category'], ('作品', '点'))
        if len(entries) == 1 and entries[0].get('title'):
            g['title'] = entries[0]['title']; g['body'] = entries[0].get('body', '')
            if entries[0].get('indexTitle'):
                g['indexTitle'] = entries[0]['indexTitle']
            if 'secondaryCategory' in entries[0]:
                secondary = entries[0]['secondaryCategory']
                if secondary not in CATEGORIES: raise ValueError('Invalid secondary NEWS category')
                g['secondaryCategory'] = secondary
        else:
            amount = f"を{g['count']}{unit}" if g['count'] is not None else 'を'
            g['title'] = f'新しい{noun}{amount}追加しました。'; g['body'] = ''
        # Bulk additions need only the count; their category already identifies the work.
        # Preserve explicit names for individual announcements and preserve source events.
        if g['category'] in WORK_ADDITIONS and (
                not entries[0].get('title') or len(entries) > 1 or
                (g['count'] is not None and g['count'] > 1 and
                 (g['url'].startswith('./') or g['category'] == 'APPAREL'))):
            unit = '商品' if g['category'] == 'APPAREL' else '作品'
            count = str(g['count']) if g['count'] is not None else ''
            g['title'] = f'{count}{unit}追加'
            if g.get('indexTitle'):
                g['indexTitle'] = g['title']
        result.append(g)
    return sorted(result, key=lambda g: (g['date'], g['publishedAt'], g['id']), reverse=True)

def articles(events, pin, today=None, *, previous=()):
    """Keep all groups in the archive, including explicitly withdrawn notices."""
    validate_pin(pin)
    today = today or datetime.now(JST).date().isoformat()
    available = groups(events, today)
    by_event = {e['id']: e for e in events}
    by_group = {g['id']: g for g in available}
    withdrawn = set()
    for event in events:
        if not event.get('replacesEventId') or event['date'] > today: continue
        source = by_event.get(event['replacesEventId'])
        if source is None or source is event or source.get('replacesEventId'):
            raise ValueError('Replacement needs an earlier, unreplaced event')
        old, new = by_group.get(group_id(source)), by_group.get(group_id(event))
        if old is None or new is None: continue
        if (old['id'] == new['id'] or old['id'] in withdrawn or
                old['contentIds'] != sorted(source['contentIds']) or
                new['contentIds'] != sorted(event['contentIds'])):
            raise ValueError('Replacement must identify a single article')
        withdrawn.add(old['id'])
    if pin['date'] <= today:
        available.append(dict(pin))
    for item in available:
        item['listed'] = item['id'] not in withdrawn
        item['displayCategory'] = category_label(item)
        if not item.get('thumbnail'):
            ids = item.get('contentIds', [])
            video = next((c[8:] for c in ids if re.fullmatch(r'youtube:[A-Za-z0-9_-]{11}', c)), None)
            image = next((c[6:] for c in ids if c.startswith('image:')), None)
            item['thumbnail'] = ('https://i.ytimg.com/vi/' + video + '/hqdefault.jpg' if video else
                                 './' + quote(image) if image else LOGO)
    ordered = sorted(available, key=lambda g: (g['date'], g.get('publishedAt', ''), g['id']), reverse=True)
    presentation(ordered, previous)
    return ordered

TOPIC_LABELS = {
    'go': '＆GO', 'comedy': '＆COMEDY', 'talk': '＆TALK', 'music': '＆MUSIC',
    'clover': '＆CLOVER', 'animation': 'アニメ', 'art': 'アート', 'design': 'デザイン',
    'photo': '写真', 'places': 'PLACES', 'shop': 'ショップ', 'website': 'サイト更新',
}
TOPIC_FOR = {'SNAP': 'photo', 'ARTWORKS': 'art', 'DESIGN': 'design', 'APPAREL': 'shop',
             'SOUND': 'music', 'MUSIC': 'music', 'ANIMATION': 'animation',
             'PLACES': 'places', 'WEBSITE': 'website'}

def topics_for(item, previous):
    # Keep editorial series assignments by article ID, never by list position.
    # A public release must lose its membership badge, even when the ID is unchanged.
    title = item['title']
    member = title.startswith('メンバー限定｜')
    topics = [key for key in previous.get('topics', []) if key in TOPIC_LABELS and key != 'clover']
    if not topics:
        if not member:
            if 'アニメコント' in title or re.search(r'[&＆]COMEDY\b', title, re.I):
                topics.extend(['comedy', 'animation'])
            elif re.search(r'[&＆]GO\b', title, re.I):
                topics.append('go')
            elif re.search(r'[&＆]TALK\b', title, re.I):
                topics.append('talk')
            elif '短編アニメ' in title:
                topics.append('animation')
        if re.search(r'[&＆]MUSIC\b|Music Video|ミュージックビデオ', title, re.I):
            topics.append('music')
        for category in (item['category'], item.get('secondaryCategory')):
            if category in TOPIC_FOR:
                topics.append(TOPIC_FOR[category])
    if member:
        topics.insert(0, 'clover')
    # An unclassified release remains visible under All with its original category.
    return list(dict.fromkeys(topics)) or [item['category'].lower()]

def presentation(archive, previous):
    previous = {row['id']: row for row in previous}
    videos = {}
    for item in archive:
        if not item['listed']:
            continue
        old = previous.get(item['id'], {})
        ids = item.get('contentIds', [])
        if old.get('contentIds', []) != ids:
            old = {}
        item['topics'] = topics_for(item, old)
        item['label'] = TOPIC_LABELS.get(item['topics'][0], item['displayCategory'])
        item['preview'] = old.get('preview') or item['thumbnail']
        slides = old.get('slides') or ['./' + quote(c[6:]) for c in ids if c.startswith('image:')]
        if slides:
            item['slides'] = slides
        if item.get('publishedAt') and len(ids) == 1 and ids[0].startswith('youtube:'):
            videos[ids[0][8:]] = item
    # A single cover for a multi-guide notice, selected by verified release time.
    for item in archive:
        if not item['listed'] or item['category'] != 'PLACES':
            continue
        candidates = []
        for ref in item.get('contentIds', []):
            if not re.fullmatch(r'place:[a-z0-9-]+', ref):
                continue
            page = ROOT / ('places-' + ref[6:] + '.html')
            if not page.is_file():
                continue
            for anchor in re.findall(r'<a\s[^>]*\bxen-cinema-cover\b[^>]*>', page.read_text()):
                match = re.search(r'(?:youtu\.be/|youtube\.com/watch\?v=)([\w-]{11})', anchor)
                if match and match[1] in videos:
                    candidates.append(videos[match[1]])
        if candidates:
            newest = max(candidates, key=lambda row: datetime.fromisoformat(row['publishedAt'].replace('Z', '+00:00')))
            item['preview'] = newest['preview']
        item['thumbnail'] = item['preview']

def category_label(item):
    categories = [item['category']]
    if item.get('secondaryCategory'):
        categories.append(item['secondaryCategory'])
    labels = [DISPLAY_CATEGORIES.get(category, category) for category in categories]
    return ' / '.join(dict.fromkeys(labels))


def display_title(item, home=False):
    title = item.get('indexTitle', item['title']) if home else item['title']
    title = title.removeprefix('メンバー限定｜')
    if home and 'comedy' in item.get('topics', []):
        title = title.removesuffix('【アニメコント】')
    return title


def paginate(archive):
    visible = [item for item in archive if item['listed']]
    # Keep the five existing page URLs. The final page also holds the oldest releases.
    last = min(MAX_PAGES - 1, max(0, len(visible) - 1) // PAGE_SIZE) * PAGE_SIZE
    return [visible[i:i + PAGE_SIZE] for i in range(0, last, PAGE_SIZE)] + [visible[last:]]

class Gallery(HTMLParser):
    def __init__(self): super().__init__(); self.paths = set()
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag != 'a' or 'gallery-item' not in a.get('class', '').split(): return
        path = unquote(urlsplit(a.get('href', '')).path).removeprefix('./')
        if path and not path.startswith('/') and '..' not in Path(path).parts and re.search(r'\.(?:jpe?g|png|webp|avif)$', path, re.I): self.paths.add(path)

def tree_images(sha):
    images = {}
    for row in git('ls-tree', '-rz', sha).split('\0'):
        if not row: continue
        meta, path = row.split('\t', 1)
        if re.search(r'\.(?:jpe?g|png|webp|avif)$', path, re.I): images[path] = meta.split()[2]
    return images

def inventory(sha):
    images = tree_images(sha); data = {}
    for category in AUTO:
        p = Gallery(); p.feed(git('show', sha + ':' + category.lower() + '.html'))
        if not p.paths: raise ValueError('Gallery missing: manual review required for ' + category)
        if not p.paths <= images.keys(): raise ValueError('Gallery contains missing image assets')
        data[category] = {p: images[p] for p in sorted(p.paths)}
    return data

def scan(state, current, publication):
    """Pure delta processing; no writes. Conservative mixed add/remove detection."""
    state = copy.deepcopy(state)
    if publication['sha'] in state['processed']: return state, []
    events = []
    for cat in AUTO:
        before = state['inventory'][cat]; after = current[cat]
        added = set(after) - set(before); removed = set(before) - set(after)
        seen_paths = set(state['seenPaths']); seen_blobs = set(state['seenBlobs'])
        unique = {}
        for path in sorted(added):
            blob = after[path]
            if path not in seen_paths and blob not in seen_blobs:
                unique.setdefault(blob, path)
        if unique:
            ids = ['image:' + path for path in unique.values()]
            event = {'id': 'pages-' + publication['sha'] + '-' + cat.lower(), 'category': cat, 'date': jst_date(publication['publishedAt']), 'publishedAt': publication['publishedAt'], 'url': './' + cat.lower() + '.html', 'contentIds': ids, 'evidence': publication['evidence']}
            if removed:
                state['pending'].append(dict(event, reason='同じ公開で削除も検出。差し替えの可能性があるため管理登録で確認。'))
            else: events.append(event)
        state['seenPaths'] = sorted(seen_paths | set(after))
        state['seenBlobs'] = sorted(seen_blobs | set(after.values()))
    state['inventory'] = current
    state['processed'].append(publication['sha'])
    state['lastPublication'] = publication
    return state, events

def article_url(item):
    url = item.get('url')
    if url and url.startswith('./'):
        target = urlsplit(url)
        path = ROOT / unquote(target.path)
        if not path.is_file() or (target.fragment and not re.search(
                r"""\bid=["']""" + re.escape(target.fragment) + r"""["']""", path.read_text())):
            url = None
    return url

def index_news_rows(archive):
    recent = [item for item in archive if item['listed']][:6]
    return '\n'.join(card(item, home=True) for item in recent)

def replace_news_block(template, contents):
    block = '<!-- NEWS:GENERATED:START -->\n' + contents + '\n<!-- NEWS:GENERATED:END -->'
    result, count = re.subn(r'<!-- NEWS:GENERATED:START -->.*?<!-- NEWS:GENERATED:END -->', lambda _: block, template, flags=re.S)
    if count != 1: raise ValueError('Exactly one NEWS output block required')
    return result

def card(item, eager=False, home=False):
    esc = html.escape
    date = item['date']
    thumb = item.get('preview') or item['thumbnail']
    label = item.get('label') or item['displayCategory']
    lang = 'en' if label.startswith('＆') or label.isascii() else 'ja'
    member = 'clover' in item.get('topics', [])
    css = 'xen-news-thumb' if home else 'news-thumb'
    if thumb == LOGO: css += ' is-logo'
    if member: css += ' news-member'
    badge = '<span class="news-exclusive">メンバー限定</span>' if member else ''
    cover = (f'<span class="{css}"><img src="{esc(thumb)}" alt="" width="480" height="270" '
             f'loading="{"eager" if eager else "lazy"}" decoding="async"'
             + (' fetchpriority="high"' if eager else '') + f'>{badge}</span>')
    url = public_href(article_url(item))
    tag = 'a' if url else 'div'
    href = f' href="{esc(url)}"' if url else ''
    if url and urlsplit(url).hostname in ('youtu.be', 'www.youtube.com', 'youtube.com'):
        href += ' data-video="true"'
    title = esc(display_title(item, home))
    if home:
        body = ''.join(f'<span class="xen-news-body">{esc(part)}</span>'
                       for part in item.get('body', '').split('\n\n') if part)
        return (f'<li class="xen-news-item" data-news-id="{esc(item["id"])}">'
                f'<{tag} class="xen-news-link"{href}>{cover}<span class="xen-news-meta">'
                f'<time class="xen-news-date" datetime="{date}">{date.replace("-", ".")}</time>'
                f'<span class="xen-news-category" lang="{lang}">{esc(label)}</span></span>'
                f'<span class="xen-news-copy"><span class="xen-news-title">{title}</span>'
                f'{body}</span></{tag}></li>')
    return (f'<li data-news-id="{esc(item["id"])}"><{tag} class="news-card"{href}>{cover}'
            f'<span class="news-copy"><span class="news-meta">'
            f'<time datetime="{date}">{date.replace("-", ".")}</time>'
            f'<span class="news-tag" lang="{lang}">{esc(label)}</span></span>'
            f'<span class="news-title">{title}</span></span></{tag}></li>')

def page_name(number):
    return 'news.html' if number == 1 else f'news-{number}.html'

SITE_URL = 'https://xencsj.github.io/portfolio/'
# Public URLs only. Archive checks and content fingerprints use the original files.
PUBLIC_PATHS = {
    'creator.html': 'profile',
    'what-is-xen.html': 'discover',
    'artworks.html': 'art',
    'snap.html': 'photo',
    'sound.html': 'music',
    'apparel.html': 'shop',
    'sns-management.html': 'sns',
    'storybooks.html': 'books',
    'animation.html': 'anime',
    'architecture.html': 'arch',
    'cinematic.html': 'film',
    'price-list.html': 'price',
    'studio.html': 'studio',
    'design.html': 'design',
    'space.html': 'space',
    'news.html': 'news',
    'places.html': 'places',
    'quiz.html': 'quiz'
}

def public_href(url):
    if not url or not url.startswith('./'):
        return url
    path = urlsplit(url).path
    return './' + PUBLIC_PATHS.get(path[2:], path[2:]) + url[len(path):]


def news_metadata(number, items):
    title = 'XENの最新情報｜XEN CREATIVE INDEX' if number == 1 else f'NEWS（{number}ページ目）｜XEN CREATIVE INDEX'
    description = 'XENの新作アニメやミュージックビデオ、YouTubeの動画公開、おでかけガイドやオンラインストアの更新情報を日付順に紹介。各記事から関連する作品や掲載ページへ進めます。'
    if number > 1:
        description = f'XENのお知らせ一覧、{number}ページ目。過去の作品公開や活動の記録を掲載。'
    if items:
        description += f'収録期間は{items[-1]["date"]}〜{items[0]["date"]}。'
    url = SITE_URL + PUBLIC_PATHS.get(page_name(number), page_name(number))
    image = urljoin(SITE_URL, items[0]['thumbnail'] if items else LOGO)
    schema = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': url + '#webpage',
        'url': url,
        'name': title,
        'description': description,
        'inLanguage': 'ja',
        'isPartOf': {'@id': SITE_URL + '#website'},
        'about': {'@id': SITE_URL + 'profile#xen'},
        'breadcrumb': {
            '@type': 'BreadcrumbList',
            'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'INDEX', 'item': SITE_URL},
                {'@type': 'ListItem', 'position': 2,
                 'name': 'NEWS' if number == 1 else f'NEWS（{number}ページ目）', 'item': url},
            ],
        },
    }
    structured_data = json.dumps(schema, ensure_ascii=False, indent=2).replace('<', '\\u003c')
    return '\n'.join([
        '<!-- NEWS:META:START -->',
        f'<title>{title}</title>',
        f'<meta name="description" content="{description}">',
        f'<link rel="canonical" href="{url}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="XEN CREATIVE INDEX">',
        f'<meta property="og:title" content="{title}">',
        f'<meta property="og:description" content="{description}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{html.escape(image, quote=True)}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{title}">',
        f'<meta name="twitter:description" content="{description}">',
        '<script type="application/ld+json">' + structured_data + '</script>',
        '<!-- NEWS:META:END -->',
    ])

class PlaceLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.pages = {}

    def handle_starttag(self, tag, attrs):
        if tag != 'a':
            return
        href = dict(attrs).get('href') or ''
        match = re.fullmatch(r'(?:\./)?(places-[a-z0-9-]+\.html)(?:[?#].*)?', href)
        if match:
            self.pages[match.group(1)] = None


def sitemap(page_count, generated=None):
    """Keep lastmod stable until page content changes, including generated NEWS.

    XML comments retain content hashes without publishing a second state file.
    This avoids resetting every URL's date on each scheduled rebuild.
    """
    generated = generated or {}
    previous = {}
    sitemap_path = ROOT / 'sitemap.xml'
    if sitemap_path.exists():
        parser = ET.XMLParser(target=ET.TreeBuilder(insert_comments=True))
        for entry in ET.fromstring(sitemap_path.read_text(), parser=parser):
            location = entry.findtext('{*}loc')
            modified = entry.findtext('{*}lastmod')
            fingerprint = next((node.text.strip().removeprefix('content-sha256: ')
                                for node in entry if node.tag is ET.Comment
                                and node.text.strip().startswith('content-sha256: ')), None)
            if location and modified and fingerprint:
                datetime.strptime(modified, '%Y-%m-%d')
                previous[location] = (fingerprint, modified)
    today = datetime.now(JST).date().isoformat()
    # Character profiles have their own canonical URL, separate from DESIGN anchors.
    characters = [name for name in ('shirowashi.html', 'takoleo.html')
                  if name in generated or (ROOT / name).is_file()]
    paths = ['', 'what-is-xen.html', *characters, *(slug + '.html' for slug in CATEGORY_TITLES),
             *(page_name(n) for n in range(1, page_count + 1))]
    # Only list published guides linked from the PLACES directory, in display order.
    if 'places.html' in generated or (ROOT / 'places.html').is_file():
        listing = generated.get('places.html')
        if listing is None:
            listing = (ROOT / 'places.html').read_text()
        guides = PlaceLinks()
        guides.feed(listing)
        guides.close()
        for filename in ['places.html', *guides.pages]:
            if filename not in paths and (filename in generated or (ROOT / filename).is_file()):
                paths.append(filename)
    if 'quiz.html' in generated or (ROOT / 'quiz.html').is_file():
        paths.append('quiz.html')
    urls = []
    for path in paths:
        url = SITE_URL + PUBLIC_PATHS.get(path, path)
        name = path or 'index.html'
        source = generated.get(name)
        if source is None and (ROOT / name).exists():
            source = (ROOT / name).read_text()
        metadata = ''
        if source is not None:
            fingerprint = hashlib.sha256(source.encode('utf-8')).hexdigest()
            old_fingerprint, old_date = previous.get(url, (None, None))
            modified = old_date if fingerprint == old_fingerprint else today
            metadata = (f'<lastmod>{modified}</lastmod>'
                        f'<!-- content-sha256: {fingerprint} -->')
        urls.append(f'  <url><loc>{html.escape(url)}</loc>{metadata}</url>\n')
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(urls) + '</urlset>\n')

def pager(number, count):
    def control(target, text, name, rel):
        if not 1 <= target <= count:
            return f'<span class="disabled" aria-disabled="true" aria-label="{name}">{text}</span>'
        return f'<a href="./{PUBLIC_PATHS.get(page_name(target), page_name(target))}#news-list" aria-label="{name}"{rel}>{text}</a>'
    links = [control(number - 1, '〈', '前のページ', ' rel="prev"')]
    for n in range(1, count + 1):
        links.append(f'<span aria-current="page" aria-label="{n}ページ目">{n}</span>' if n == number
                     else control(n, str(n), f'{n}ページ目', ''))
    links.append(control(number + 1, '〉', '次のページ', ' rel="next"'))
    return '<nav class="news-pages" aria-label="お知らせのページ切り替え">' + ''.join(links) + '</nav>'

def generate(check=False):
    previous = read('news-archive.json') if (ROOT / 'news-archive.json').is_file() else []
    archive = articles(read('news-events.json'), read('news-pinned.json'), previous=previous)
    pages = paginate(archive)
    template = (ROOT / 'news.html').read_text()
    files = {'news-archive.json': json.dumps(archive, ensure_ascii=False, indent=2) + '\n'}
    files['index.html'] = replace_news_block((ROOT / 'index.html').read_text(), index_news_rows(archive))
    for number, items in enumerate(pages, 1):
        listing = '<ul class="news-list" id="news-results">' + '\n'.join(card(e, eager=i == 0) for i, e in enumerate(items)) + '</ul>' if items else '<ul class="news-list" id="news-results"></ul><p>現在、お知らせはありません。</p>'
        result = replace_news_block(template, listing + '\n' + pager(number, len(pages)))
        result, count = re.subn(r'<!-- NEWS:META:START -->.*?<!-- NEWS:META:END -->',
                                lambda _: news_metadata(number, items), result, flags=re.S)
        if count != 1:
            raise ValueError('Expected one NEWS metadata block')
        files[page_name(number)] = result
    files['sitemap.xml'] = sitemap(len(pages), files)
    obsolete = [ROOT / page_name(n) for n in range(len(pages) + 1, MAX_PAGES + 1)
                if (ROOT / page_name(n)).exists()]
    for path in obsolete:
        if '<!-- NEWS:GENERATED:START -->' not in path.read_text():
            raise ValueError(f'Refusing to remove unrelated file {path.name}')
    for name, value in files.items():
        path = ROOT / name
        if path.exists() and value == path.read_text(): continue
        if check: raise ValueError(f'Run python news.py to refresh {name}')
        path.write_text(value)
    if check and obsolete: raise ValueError('Obsolete NEWS pages remain')
    for path in obsolete: path.unlink()
    return pages

def api(path, method='GET'):
    req = urllib.request.Request('https://api.github.com/repos/' + os.environ['GITHUB_REPOSITORY'] + '/' + path, method=method, headers={'Authorization': 'Bearer ' + os.environ['GH_TOKEN'], 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'})
    with urllib.request.urlopen(req, timeout=45) as r: return json.load(r)

def registered_event(r, publication):
    """An on-site addition date must never replace a verified music/video release date."""
    release = r.get('releaseDate')
    if r['category'] in RELEASE_CATEGORIES and not release:
        raise ValueError('Music/video registration needs verified releaseDate and releaseEvidence')
    date = jst_date(publication['publishedAt'])
    evidence = publication['evidence']
    if release:
        if datetime.strptime(release, '%Y-%m-%d').date().isoformat() != release or not r.get('releaseEvidence'):
            raise ValueError('Invalid or unsupported original release date')
        if release > date: raise ValueError('Work is not publicly released yet')
        date, evidence = release, {'release': r['releaseEvidence'], 'deployment': evidence}
    result = {'id': r['id'], 'category': r['category'], 'date': date,
              'sitePublishedAt': publication['publishedAt'], 'url': './'+r['page']+r.get('anchor',''),
              'contentIds': r['contentIds'], 'countKnown': r.get('countKnown',True), 'evidence': evidence}
    if not release: result['publishedAt'] = publication['publishedAt']
    for field in ('title', 'thumbnail', 'article'):
        if field in r: result[field] = r[field]
    return result

YOUTUBE_CHANNEL = 'UCYuIs5YtItcCox9GrriivLA'
YOUTUBE_FEED = 'https://www.youtube.com/feeds/videos.xml?playlist_id='


def sync_youtube_events(events, data, *, add_missing=True):
    """Merge the site's verified YouTube feed metadata into its durable NEWS registry.

    A video's ID is its identity even when it moves from membership to public
    release or its title changes. Historical release dates and existing links
    are preserved. Only the current, validated recent list adds new records.
    """
    if (data.get('schemaVersion') != 1 or data.get('source') != 'youtube_playlists' or
            data.get('channelId') != YOUTUBE_CHANNEL or not isinstance(data.get('items'), list)):
        raise ValueError('Unverified YouTube feed cache')
    result = copy.deepcopy(events)
    withdrawn = {event['replacesEventId'] for event in events if event.get('replacesEventId')}
    incoming = set()
    for video in data['items']:
        video_id = video.get('id', '')
        title = video.get('title', '').strip()
        if (not re.fullmatch(r'[A-Za-z0-9_-]{11}', video_id) or video_id in incoming or
                not title or type(video.get('membersOnly')) is not bool or
                video.get('url') != 'https://www.youtube.com/watch?v=' + video_id or
                video.get('thumbnail') != f'https://i.ytimg.com/vi/{video_id}/hqdefault.jpg'):
            raise ValueError('Invalid recent YouTube record')
        incoming.add(video_id)
        published_at = video['publishedAt']
        date = jst_date(published_at)
        if datetime.fromisoformat(published_at.replace('Z', '+00:00')) > datetime.now(timezone.utc):
            continue
        marker = 'youtube:' + video_id
        title = re.sub(r'^(?:メンバー限定｜)+', '', title)
        if video['membersOnly']:
            title = 'メンバー限定｜' + title
        playlist = ('UUMF' if video['membersOnly'] else 'UULF') + YOUTUBE_CHANNEL[2:]
        evidence = {'video': video['url'], 'playlist': YOUTUBE_FEED + playlist}
        matches = [event for event in result if marker in event.get('contentIds', [])]
        if matches:
            # A deliberately withdrawn notice or grouped record should stay editorially intact.
            for event in matches:
                if event['id'] in withdrawn or event.get('contentIds') != [marker]:
                    continue
                event['title'] = title
                if 'indexTitle' in event:
                    event['indexTitle'] = title
                event['thumbnail'] = video['thumbnail']
                event['metadataEvidence'] = evidence
                event['membersOnly'] = video['membersOnly']
                if event['date'] == date and not event.get('publishedAt'):
                    event['publishedAt'] = published_at
            continue
        if add_missing:
            result.append({'id': 'video-' + video_id, 'article': True, 'category': 'YOUTUBE',
                           'date': date, 'publishedAt': published_at, 'title': title,
                           'url': video['url'], 'thumbnail': video['thumbnail'],
                           'contentIds': [marker], 'membersOnly': video['membersOnly'],
                           'evidence': evidence, 'metadataEvidence': evidence})
    return result


def refresh():
    """Read successful deployment statuses, then inspect that exact published Git tree."""
    state = read('news-state.json'); events = read('news-events.json')
    baseline = state['baselineSha']; cutoff = state['baselinePublishedAt']
    publications = []
    for page in range(1, 21):
        deployments = api(f'deployments?environment=github-pages&per_page=100&page={page}')
        if not deployments: break
        stop = False
        for d in deployments:
            if d['created_at'] < cutoff: stop = True; continue
            sha = d['sha']
            if sha in state['processed']: continue
            # Successful first-party Pages deployments only; no PR branch code execution.
            if d.get('ref') not in ('main', 'refs/heads/main', sha): continue
            if subprocess.run(['git','merge-base','--is-ancestor',baseline,sha], cwd=ROOT).returncode: continue
            if subprocess.run(['git','merge-base','--is-ancestor',sha,'HEAD'], cwd=ROOT).returncode: continue
            successes = [s for s in api(f'deployments/{d["id"]}/statuses?per_page=100') if s['state'] == 'success' and s.get('environment_url', '').rstrip('/') == PIN['url'].rstrip('/')]
            if not successes: continue
            s = min(successes, key=lambda s:s['created_at'])
            publications.append({'sha':sha, 'publishedAt':s['created_at'], 'evidence':s.get('log_url') or d['statuses_url']})
        if stop: break
    else: raise RuntimeError('Deployment history exceeds scan window; review before advancing')
    for p in sorted(publications, key=lambda p:p['publishedAt']):
        if p['sha'] in state['processed']: continue
        previous = state.get('lastPublication', {}).get('sha', baseline)
        # Do not treat a rollback or stale deployment as a new publication.
        if subprocess.run(['git','merge-base','--is-ancestor',previous,p['sha']], cwd=ROOT).returncode: continue
        # Optional explicit registrations: use stable IDs and a unique marker/asset on the published page.
        try: registrations = json.loads(git('show', p['sha'] + ':news-content.json'))
        except subprocess.CalledProcessError: registrations = []
        known = {e['id'] for e in events}
        current = inventory(p['sha'])
        # NEWS-only deployments must be a no-op: never create a bot-commit loop.
        if current == state['inventory'] and not any(r.get('status') == 'published' and r['id'] not in known for r in registrations): continue
        state, added = scan(state, current, p); events.extend(added)
        for r in registrations:
            if r['id'] in known or r.get('status') != 'published': continue
            if r['category'] not in CATEGORIES or not re.fullmatch(r'[a-z0-9-]+\.html', r['page']): raise ValueError('Invalid managed registration')
            source = git('show',p['sha'] + ':' + r['page'])
            if not r.get('marker') or r['marker'] not in source: raise ValueError('Registered work marker missing in deployed page')
            events.append(registered_event(r, p))
            known.add(r['id'])
    # A successful Pages deployment may contain an updated official YouTube feed cache.
    # Persist recent records before generating NEWS so older videos are not lost
    # when the six-item creator cache rolls over.
    if (ROOT / 'youtube-latest.json').is_file():
        events = sync_youtube_events(events, read('youtube-latest.json'))
    # Validate first; errors must not partially update files.
    articles(events, read('news-pinned.json'))
    write('news-state.json', state); write('news-events.json', events)
    generate()

if __name__ == '__main__':
    parser = argparse.ArgumentParser(); parser.add_argument('--refresh', action='store_true'); parser.add_argument('--check', action='store_true'); args = parser.parse_args()
    if args.refresh: refresh()
    else: print(json.dumps(generate(args.check), ensure_ascii=False, indent=2))