import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from xml.etree import ElementTree as ET

import update_youtube_latest as updater

NOW = dt.datetime(2026, 10, 19, tzinfo=dt.timezone.utc)


def feed(playlist, numbers):
    rows = ''
    for day in numbers:
        video_id = f'test{day:07d}'
        rows += f"""<entry>
        <yt:videoId>{video_id}</yt:videoId><yt:channelId>{updater.CHANNEL}</yt:channelId>
        <title>Test {day}</title>
        <link rel="alternate" href="https://www.youtube.com/watch?v={video_id}"/>
        <published>2026-10-{day:02d}T00:00:00+00:00</published>
        <updated>2026-11-01T00:00:00Z</updated>
        </entry>"""
    return ET.fromstring(f"""<feed xmlns="{updater.NS['atom']}" xmlns:yt="{updater.NS['yt']}">
        <yt:playlistId>{playlist}</yt:playlistId><yt:channelId>{updater.CHANNEL}</yt:channelId>
        {rows}</feed>""")


class LatestVideosTests(unittest.TestCase):
    def setUp(self):
        self.public = feed(updater.PUBLIC, [4, 1, 7, 2, 6])
        self.members = feed(updater.MEMBERS, [5, 3, 7])
        self.feeds = {updater.PUBLIC: self.public, updater.MEMBERS: self.members}
        reader = patch.object(updater, 'read_feed', side_effect=self.feeds.__getitem__)
        reader.start()
        self.addCleanup(reader.stop)

    def test_six_in_publication_order_with_public_precedence(self):
        data = updater.latest(NOW)
        self.assertEqual([v['title'] for v in data['items']], [f'Test {n}' for n in range(7, 1, -1)])
        self.assertEqual([v['membersOnly'] for v in data['items']], [False, False, True, False, True, False])

    def test_next_upload_displaces_only_the_oldest(self):
        self.members.extend(feed(updater.MEMBERS, [8]).findall('{*}entry'))
        old = updater.latest(NOW)['items']
        self.assertEqual([v['title'] for v in old], [f'Test {n}' for n in range(8, 2, -1)])
        self.assertTrue(old[0]['membersOnly'])

    def test_skip_shorts_lives_future(self):
        extra = feed(updater.PUBLIC, [8, 9, 20]).findall('{*}entry')
        for row, kind in zip(extra, ['shorts', 'live']):
            row.find('{*}link').set('href', 'https://www.youtube.com/'+kind+'/'+row.findtext('{*}videoId'))
        self.public.extend(extra)
        self.assertEqual(updater.latest(NOW)['items'][0]['title'], 'Test 7')

    def test_wrong_channel_bad_link_or_date(self):
        for field in ['channelId', 'videoId', 'title', 'published', 'link']:
            with self.subTest(field=field):
                data = feed(updater.PUBLIC, [3])
                data.find('{*}entry/{*}'+field).clear()
                with self.assertRaises((updater.UpdateError, ValueError)):
                    list(updater.entries(data, updater.PUBLIC, NOW))

    def test_wrong_playlist(self):
        self.feeds[updater.MEMBERS] = self.public
        with self.assertRaises(updater.UpdateError):
            updater.latest(NOW)

    def test_incomplete_result_never_replaces_last_good_file(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / 'latest.json'
            self.assertTrue(updater.refresh(path))
            original = path.read_bytes()
            self.assertEqual(len(json.loads(original)['items']), 6)
            self.assertFalse(updater.refresh(path))
            for numbers in [[], [1]]:
                self.feeds[updater.MEMBERS] = feed(updater.MEMBERS, numbers)
                with self.assertRaises(updater.UpdateError):
                    updater.refresh(path)
                self.assertEqual(path.read_bytes(), original)
            with patch.object(updater, 'read_feed', side_effect=[self.public, OSError('offline')]):
                with self.assertRaises(OSError):
                    updater.refresh(path)
            self.assertEqual(path.read_bytes(), original)


if __name__ == '__main__':
    unittest.main()
