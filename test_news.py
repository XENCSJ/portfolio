import copy, json, re, tempfile, unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest.mock import patch
import news
import xml.etree.ElementTree as ET

NOW = '2026-10-20'
def event(i, category='SNAP', date='2026-10-20', ids=None):
    return {'id':str(i),'category':category,'date':date,'contentIds':ids or [str(i)],'url':'./'+category.lower()+'.html','evidence':'test-fixture'}
def state():
    return {'inventory':{'SNAP':{'old.jpg':'old'},'ARTWORKS':{'art.jpg':'art'}},'seenPaths':['old.jpg','art.jpg'],'seenBlobs':['old','art'],'processed':['baseline'],'pending':[]}
def publication():
    return {'sha':'published','publishedAt':'2026-10-19T15:01:00Z','evidence':'successful-pages-deployment'}


def verified_videos(items):
    return {'schemaVersion': 1, 'source': 'youtube_playlists',
            'channelId': news.YOUTUBE_CHANNEL, 'items': items}

def video(id='ABCdef12345', title='作品名', members=True):
    return {'id': id, 'title': title, 'url': 'https://www.youtube.com/watch?v=' + id,
            'thumbnail': 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
            'publishedAt': '2026-10-19T18:15:00Z', 'membersOnly': members}

class NewsTests(unittest.TestCase):
    def test_public_paths_preserve_queries_and_fragments(self):
        self.assertEqual(news.public_href('./creator.html?from=top#meet-xen'), './profile?from=top#meet-xen')
        self.assertEqual(news.public_href('./apparel.html'), './shop')
        self.assertEqual(news.public_href('./places-chiikawa.html'), './places-chiikawa.html')
        self.assertEqual(news.public_href('https://example.org/sound.html'), 'https://example.org/sound.html')

    def test_character_pages_have_stable_canonical_sitemap_entries(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(news, 'ROOT', Path(directory)):
            pages = {'shirowashi.html': 'Shiro', 'takoleo.html': 'Tako'}
            xml = news.sitemap(1, pages)
            urls = [node.text for node in ET.fromstring(xml).findall('.//{*}loc')]
            for name, data in pages.items():
                self.assertEqual(urls.count(news.SITE_URL + name), 1)
                (news.ROOT / name).write_text(data)
            self.assertFalse(any('#' in url for url in urls))
            (news.ROOT / 'sitemap.xml').write_text(xml)
            self.assertEqual(news.sitemap(1), xml)


    def test_sitemap_rebuild_does_not_refresh_unchanged_dates(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'index.html').write_text('home')
            (root / 'creator.html').write_text('profile')
            with patch.object(news, 'ROOT', root), patch.object(news, 'datetime', wraps=datetime) as clock:
                clock.now.return_value = datetime(2026, 11, 15, tzinfo=news.JST)
                original = news.sitemap(1)
                (root / 'sitemap.xml').write_text(original)
                clock.now.return_value = datetime(2026, 11, 22, tzinfo=news.JST)
                self.assertEqual(news.sitemap(1), original)
                (root / 'creator.html').write_text('updated profile')
                modified = news.sitemap(1)
                dates = {e.findtext('{*}loc'): e.findtext('{*}lastmod') for e in ET.fromstring(modified)}
                self.assertEqual(dates[news.SITE_URL], '2026-11-15')
                self.assertEqual(dates[news.SITE_URL + 'profile'], '2026-11-22')
                # No fabricated update date for a page whose source is unavailable.
                self.assertIsNone(dates[news.SITE_URL + 'music'])

    def test_sitemap_uses_pending_news_and_removes_obsolete_pages(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'news.html').write_text('old news')
            with patch.object(news, 'ROOT', root), patch.object(news, 'datetime', wraps=datetime) as clock:
                clock.now.return_value = datetime(2026, 11, 15, tzinfo=news.JST)
                (root / 'sitemap.xml').write_text(news.sitemap(3))
                clock.now.return_value = datetime(2026, 11, 16, tzinfo=news.JST)
                pending = {'news.html': 'new news', 'news-2.html': 'older news'}
                updated = news.sitemap(2, pending)
                entries = {e.findtext('{*}loc'): e.findtext('{*}lastmod') for e in ET.fromstring(updated)}
                self.assertEqual(entries[news.SITE_URL + 'news'], '2026-11-16')
                self.assertEqual(entries[news.SITE_URL + 'news-2.html'], '2026-11-16')
                self.assertNotIn(news.SITE_URL + 'news-3.html', entries)
                (root / 'sitemap.xml').write_text(updated)
                for name, source in pending.items(): (root / name).write_text(source)
                clock.now.return_value = datetime(2026, 11, 23, tzinfo=news.JST)
                self.assertEqual(news.sitemap(2), updated)

    def test_archive_labels_and_safe_markup(self):
        records = [dict(event('design'), title='<script>x</script>'), event('art','ARTWORKS')]
        archive = news.articles(records, news.PIN, NOW)
        for item in archive:
            self.assertEqual(item['displayCategory'], {'SNAP': 'PHOTOGRAPHY', 'ARTWORKS': 'ART GALLERY', 'WEBSITE': 'NEWS'}[item['category']])
            self.assertTrue(item['thumbnail'])
            self.assertNotIn('<script>', news.card(item))
        self.assertTrue(any('&lt;script&gt;' in news.card(item) for item in archive))


    def test_bulk_additions_match_index_and_archive(self):
        records = [event('art', 'ARTWORKS', ids=['a','b','c','d','e']),
                   dict(event('shop','APPAREL',ids=['f','g']), article=True,
                        title='新商品2点をオンラインストアに追加')]
        archive = news.articles(records,news.PIN,NOW)
        by_category = {item['category']: item for item in archive}
        for category, title, label, tag in [('ARTWORKS','5作品追加','ART GALLERY','アートギャラリー'),
                                            ('APPAREL','2商品追加','APPAREL','ショップ')]:
            item = by_category[category]
            self.assertEqual(item['title'], title)
            self.assertEqual(item['displayCategory'],label)
            for markup in (news.card(item),news.index_news_rows([item])):
                self.assertIn(title, markup)
                self.assertIn(tag, markup)
                self.assertIn('<img src=', markup)
                self.assertNotIn('xen-news-arrow', markup)

    def test_series_and_new_posts_survive_rebuild(self):
        videos = [video(), video('ABCdef12346', '新作【アニメコント】', False),
                  video('ABCdef12347','新作', False), video('ABCdef12348','新作', False)]
        events = news.sync_youtube_events([], verified_videos(videos))
        old = [{'id': 'video-ABCdef12347', 'topics': ['go'], 'preview': './custom.webp',
                'contentIds': ['youtube:ABCdef12347']}]
        first = news.articles(events, news.PIN, NOW, previous=old)
        self.assertEqual(news.articles(events, news.PIN, NOW, previous=first), first)
        items = {row['id']: row for row in first}
        self.assertEqual(items['video-ABCdef12347']['preview'], './custom.webp')
        self.assertEqual(items['video-ABCdef12347']['label'], '＆GO')
        self.assertEqual(items['video-ABCdef12346']['topics'], ['comedy', 'animation'])
        self.assertEqual(items['video-ABCdef12348']['label'], 'YouTube')
        self.assertIn('news-exclusive', news.card(items['video-ABCdef12345']))
        public = news.sync_youtube_events(events, verified_videos([video(members=False)]))
        changed = news.articles(public, news.PIN, NOW, previous=first)
        new = next(row for row in changed if row['id'] == 'video-ABCdef12345')
        self.assertNotIn('clover', new['topics'])
        self.assertNotIn('news-exclusive', news.card(new))

    def test_multiple_places_use_one_newest_video(self):
        videos = [video('ABCdef12345','一つ目',False),
                  dict(video('ABCdef12346','二つ目',False),publishedAt='2026-10-20T00:00:00Z')]
        events = news.sync_youtube_events([], verified_videos(videos))
        events.append(event('places', 'PLACES', ids=['place:a','place:b']))
        with tempfile.TemporaryDirectory() as directory, patch.object(news, 'ROOT', Path(directory)):
            for name, row in zip(('a', 'b'), videos):
                (news.ROOT / f'places-{name}.html').write_text(
                    f'<a class="xen-cinema-cover" href="{row["url"]}"></a>')
            guide = next(row for row in news.articles(events, news.PIN, NOW) if row['category'] == 'PLACES')
            self.assertEqual(guide['preview'], videos[1]['thumbnail'])
            self.assertEqual(news.card(guide).count('<img '), 1)

    def test_recent_youtube_sync_remains_idempotent(self):
        v = video()
        data = verified_videos([v])
        events = news.sync_youtube_events([],data)
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]['date'],NOW)
        self.assertEqual(events[0]['title'],'メンバー限定｜作品名')
        self.assertEqual(news.sync_youtube_events(events,data),events)
        # Membership-to-public transition updates the same record, never changes original release date.
        public = dict(v,title='新しいタイトル',membersOnly=False,publishedAt='2026-10-20T18:15:00Z')
        updated = news.sync_youtube_events(events,verified_videos([public]))
        self.assertEqual(len(updated),1)
        self.assertEqual(updated[0]['date'],NOW)
        self.assertEqual(updated[0]['title'],'新しいタイトル')
        self.assertEqual(updated[0]['id'],events[0]['id'])
        self.assertEqual(news.sync_youtube_events(updated,verified_videos([])),updated)

    def test_recent_youtube_sync_allows_no_unverified_records(self):
        with self.assertRaises(ValueError):
            news.sync_youtube_events([],dict(verified_videos([video()]),channelId='other'))
        for change in ({'url':'https://example.com/watch?v=ABCdef12345'}, {'membersOnly':'true'}):
            with self.assertRaises(ValueError):
                news.sync_youtube_events([],verified_videos([dict(video(),**change)]))
        with self.assertRaises(ValueError):
            news.sync_youtube_events([],verified_videos([video(),video()]))

    def test_replaced_article_is_only_in_history(self):
        archive = news.articles(news.read('news-events.json'), news.PIN)
        listed = [item for item in archive if item['listed']]
        shown = [item for page in news.paginate(archive) for item in page]
        self.assertTrue(any('youtube:X3DrK_IgSzg' in e.get('contentIds', []) for e in archive))
        self.assertFalse(any('youtube:X3DrK_IgSzg' in e.get('contentIds', []) for e in listed))
        self.assertEqual(sum('youtube:Df4ekWvuGng' in e.get('contentIds', []) for e in listed), 1)
        self.assertEqual(shown, listed[:50])
        self.assertEqual([e['date'] for e in shown], sorted((e['date'] for e in shown), reverse=True))

    def test_home_follows_the_six_latest_listed_news(self):
        archive = news.articles(news.read('news-events.json'), news.PIN)
        hidden = dict(archive[0], id='hidden', listed=False)
        rows = news.index_news_rows([hidden, *archive])
        self.assertEqual(re.findall(r'data-news-id="([^"]+)"', rows),
                         [a['id'] for a in news.paginate(archive)[0][:6]])
        self.assertEqual(news.index_news_rows([hidden]), '')

    def test_generated_files_at_five_pages_and_after_removal(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'index.html').write_text((news.ROOT / 'index.html').read_text())
            (root / 'news.html').write_text((news.ROOT / 'news.html').read_text())
            (root / 'news-pinned.json').write_text(json.dumps(news.PIN))
            events = []
            with patch.object(news, 'ROOT', root):
                # The protected renewal is also a dated article and consumes one slot.
                for i in range(51):
                    day = (date(2025, 1, 1) + timedelta(days=i)).isoformat()
                    events.append(dict(event(f'post-{i:02}', 'EVENT', day), article=True, url=''))
                    if i not in (48, 49, 50): continue
                    (root / 'news-events.json').write_text(json.dumps(events))
                    pages = news.generate()
                    self.assertEqual([len(page) for page in pages], [10]*5)
                    self.assertEqual(len(news.read('news-archive.json')), len(events)+1)
                    index = (root / 'index.html').read_text().split('<!-- NEWS:GENERATED:START -->')[1].split('<!-- NEWS:GENERATED:END -->')[0]
                    self.assertEqual(index.count('data-news-id='), 6)
                    self.assertEqual(re.findall(r'data-news-id="([^"]+)"', index),
                                     [item['id'] for item in pages[0][:6]])
                    self.assertNotIn('href=""', index)
                    html = (root / 'news-5.html').read_text()
                    self.assertEqual(html.count('data-news-id='), 10)
                    self.assertEqual(html.count('id="news-results"'), 1)
                    self.assertEqual(html.count('class="news-picker"'), 1)
                    self.assertNotIn('rel="next"', html)
                    self.assertEqual(re.findall(r'data-news-id="([^"]+)"', html),
                                     [f'post-{j:02}' for j in range(i - 39, i - 49, -1)])
                    self.assertEqual(news.read('news-events.json'), events)
                    # Each generated page must describe itself, not inherit page one's URL.
                    for number in range(1, 6):
                        source = (root / news.page_name(number)).read_text()
                        raw = re.search(r'<script type="application/ld\+json">(.*?)</script>', source, re.S).group(1)
                        schema = json.loads(raw)
                        expected = news.SITE_URL + ('news' if number == 1 else news.page_name(number))
                        self.assertEqual(schema['url'], expected)
                        self.assertEqual(schema['@id'], expected + '#webpage')
                        self.assertEqual(schema['breadcrumb']['itemListElement'][-1]['item'], expected)
                        self.assertIn('<title>' + schema['name'] + '</title>', source)
                (root / 'news-events.json').write_text(json.dumps(events[:9]))
                news.generate()
                self.assertFalse((root / 'news-2.html').exists())
                self.assertFalse((root / 'news-5.html').exists())
                news.generate(check=True)

    def test_youtube_links_are_restricted(self):
        self.assertTrue(news.safe_url('https://youtu.be/Df4ekWvuGng'))
        for url in ['javascript:alert(1)', 'https://youtu.be.evil.test/Df4ekWvuGng', 'https://youtu.be/Df4ekWvuGng?redirect=evil']:
            self.assertFalse(news.safe_url(url))
    def test_page_boundaries_and_archive_retention(self):
        for count, sizes in [(0, [0]), (1,[1]), (10,[10]), (11,[10,1]), (49,[10]*4+[9]),
                             (50,[10]*5), (51,[10]*5), (52,[10]*5), (68,[10]*5)]:
            # Many independent announcements may share the same date and category.
            events = [dict(event(f'item-{i:03}', 'EVENT', '2026-10-01'), article=True,
                           title=f'Event {i}', url='') for i in range(count)]
            before = copy.deepcopy(events)
            archive = news.articles(events, news.PIN, '2026-10-02')
            pages = news.paginate(archive)
            self.assertEqual([len(page) for page in pages], sizes)
            self.assertEqual(len(archive), count)
            self.assertEqual(events, before)
            flat = [item['id'] for page in pages for item in page]
            self.assertEqual(flat, [item['id'] for item in archive[:50]])
            if count == 51:
                self.assertNotIn(archive[-1]['id'], flat)
                hidden = dict(archive[0], id='hidden', listed=False)
                self.assertEqual(news.paginate([hidden, *archive]), pages)
                self.assertNotIn('href=', news.card(archive[0]))
            for n in range(1, len(pages)+1):
                markup = news.pager(n, len(pages))
                self.assertEqual(markup.count('aria-current="page"'), 1)
                self.assertEqual('rel="prev"' in markup, n > 1)
                self.assertEqual('rel="next"' in markup, n < len(pages))
                self.assertEqual(markup.count('ページ目'), len(pages))

    def test_original_release_date_overrides_site_addition(self):
        r=dict(id='film',category='CINEMATIC',page='cinematic.html',contentIds=['youtube:film'],releaseDate='2025-11-04',releaseEvidence='official-release-page')
        e=news.registered_event(r,publication())
        self.assertEqual(e['date'],'2025-11-04')
        self.assertEqual(e['sitePublishedAt'],publication()['publishedAt'])
        self.assertEqual(news.groups([e],NOW)[0]['date'],'2025-11-04')
        del r['releaseDate']
        with self.assertRaises(ValueError):news.registered_event(r,publication())
    def test_fixed_article_cannot_enter_normal_registry(self):
        with self.assertRaises(ValueError):news.articles([dict(news.PIN,contentIds=['renewal'],evidence='test')],news.PIN,NOW)
    def test_fixed_title_exact(self):
        self.assertEqual(news.PIN['title'],'ホームページリニューアル')
    def test_C_twenty_photos_one_news(self):
        s=state();current=copy.deepcopy(s['inventory']);current['SNAP'].update({f'new{i}.jpg':f'blob{i}' for i in range(20)})
        after,added=news.scan(s,current,publication());shown=news.groups(added,NOW)
        self.assertEqual(len(shown),1);self.assertEqual(shown[0]['count'],20)
        again,extra=news.scan(after,current,publication());self.assertEqual(extra,[]);self.assertEqual(again,after)
    def test_D_same_day_different_categories(self):
        self.assertEqual(len(news.groups([event(1),event(2,'ARTWORKS')],NOW)),2)
    def test_E_pin_never_mutated(self):
        pin=news.read('news-pinned.json');before=copy.deepcopy(pin)
        for i in range(5): news.articles([event(i),event(i)],pin,NOW)
        self.assertEqual(pin,before);self.assertEqual(pin,news.PIN)
        pin['date']='2026-10-21'
        with self.assertRaises(ValueError):news.articles([],pin,NOW)
    def test_same_day_merge_and_duplicate_ids(self):
        g=news.groups([event(1,ids=['a','b']),event(2,ids=['b','c'])],NOW)
        self.assertEqual(len(g),1);self.assertEqual(g[0]['count'],3)
    def test_reorder_copy_and_image_replacement_no_news(self):
        s=state();current=copy.deepcopy(s['inventory']);current['SNAP']['old.jpg']='edited'
        self.assertEqual(news.scan(s,current,publication())[1],[])
    def test_replacement_new_path_needs_review(self):
        s=state();current=copy.deepcopy(s['inventory']);current['SNAP']={'new.jpg':'new'}
        after,added=news.scan(s,current,publication());self.assertEqual(added,[]);self.assertEqual(len(after['pending']),1)
    def test_renamed_identical_image_not_counted(self):
        s=state();current=copy.deepcopy(s['inventory']);current['SNAP']['copy.jpg']='old'
        self.assertEqual(news.scan(s,current,publication())[1],[])
    def test_removed_reintroduced_image_not_counted(self):
        s=state();s['inventory']['SNAP']={};current=copy.deepcopy(s['inventory']);current['SNAP']['old.jpg']='old'
        self.assertEqual(news.scan(s,current,publication())[1],[])
    def test_unknown_counts_omitted(self):
        e=event(1);e['countKnown']=False
        self.assertIsNone(news.groups([e],NOW)[0]['count']);self.assertNotIn('1',news.groups([e],NOW)[0]['title'])
    def test_jst_midnight_and_future(self):
        self.assertEqual(news.jst_date('2026-10-19T15:00:00Z'),'2026-10-20')
        self.assertEqual(news.groups([event(1,date='2026-10-21')],NOW),[])
    def test_failed_or_unpublished_data_not_date_stamped(self):
        with self.assertRaises(ValueError):news.jst_date('2026-10-20T10:00:00')
        e=event(1);del e['evidence']
        with self.assertRaises(ValueError):news.groups([e],NOW)
    def test_output_is_current(self):news.generate(check=True)
    def test_news_only_deployment_does_not_start_commit_loop(self):
        s=state();s.update(baselineSha='baseline',baselinePublishedAt='2026-10-19T00:00:00Z')
        d={'id':1,'sha':'published','ref':'main','created_at':'2026-10-19T15:00:00Z','statuses_url':'statuses'}
        def api(path):
            if '/statuses' in path:return [{'state':'success','environment_url':news.PIN['url'],'created_at':'2026-10-19T15:01:00Z','log_url':'log'}]
            return [d] if path.endswith('&page=1') else []
        data={'news-state.json':s,'news-events.json':[],'news-pinned.json':news.PIN,'youtube-latest.json':verified_videos([])}
        writes={}
        with patch.object(news,'api',side_effect=api),patch.object(news,'read',side_effect=data.__getitem__),patch.object(news,'write',side_effect=lambda k,v:writes.update({k:v})),patch.object(news,'inventory',return_value=s['inventory']),patch.object(news,'git',return_value='[]'),patch.object(news.subprocess,'run') as run,patch.object(news,'generate'):
            run.return_value.returncode=0;news.refresh()
        self.assertEqual(writes['news-state.json'],s)
        self.assertEqual(writes['news-events.json'],[])
    def test_failed_deployment_never_scans_content(self):
        s=state();s.update(baselineSha='baseline',baselinePublishedAt='2026-10-19T00:00:00Z')
        d={'id':1,'sha':'failed','ref':'main','created_at':'2026-10-19T15:00:00Z'}
        def api(path):
            if '/statuses' in path:return [{'state':'failure'}]
            return [d] if path.endswith('&page=1') else []
        data={'news-state.json':s,'news-events.json':[],'news-pinned.json':news.PIN,'youtube-latest.json':verified_videos([])}
        with patch.object(news,'api',side_effect=api),patch.object(news,'read',side_effect=data.__getitem__),patch.object(news,'write'),patch.object(news,'inventory') as inv,patch.object(news.subprocess,'run') as run,patch.object(news,'generate'):
            run.return_value.returncode=0;news.refresh();inv.assert_not_called()

if __name__=='__main__':unittest.main()
