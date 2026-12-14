"""Refresh CREATOR from XEN CSJ's public YouTube playlist feeds."""
import datetime as dt
import json
from pathlib import Path
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET

OUTPUT = Path(__file__).with_name('youtube-latest.json')
CHANNEL = 'UCYuIs5YtItcCox9GrriivLA'
PUBLIC = 'UULFYuIs5YtItcCox9GrriivLA'
MEMBERS = 'UUMFYuIs5YtItcCox9GrriivLA'
LIMIT = 6
NS = {'atom': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}


class UpdateError(Exception):
    pass


def read_feed(playlist):
    url = 'https://www.youtube.com/feeds/videos.xml?playlist_id=' + playlist
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=25) as response:
                return ET.fromstring(response.read(2_000_000))
        except (OSError, ET.ParseError) as error:
            if attempt == 2:
                raise UpdateError(f'Could not read {playlist} ({error}).') from error
            time.sleep(3 * (attempt + 1))


def entries(feed, playlist, now):
    if (feed.findtext('yt:channelId', namespaces=NS) != CHANNEL or
            feed.findtext('yt:playlistId', namespaces=NS) != playlist):
        raise UpdateError('Unexpected YouTube channel or playlist.')
    rows = feed.findall('atom:entry', NS)
    if not rows:
        raise UpdateError('Empty playlist response.')
    for entry in rows:
        video_id = entry.findtext('yt:videoId', '', NS)
        if not re.fullmatch(r'[\w-]{11}', video_id, re.ASCII) or entry.findtext('yt:channelId', '', NS) != CHANNEL:
            raise UpdateError('Invalid entry or unexpected channel.')
        link = entry.find('atom:link[@rel="alternate"]', NS)
        href = link.get('href', '') if link is not None else ''
        if href.startswith(('https://www.youtube.com/shorts/', 'https://www.youtube.com/live/')):
            continue
        title = entry.findtext('atom:title', '', NS).strip()
        if not title or href != 'https://www.youtube.com/watch?v=' + video_id:
            raise UpdateError('Missing title or inconsistent YouTube URL.')
        published = dt.datetime.fromisoformat(entry.findtext('atom:published', '', NS))
        if published.tzinfo is None:
            raise UpdateError('Publication time is missing its time zone.')
        if published > now:
            continue
        yield {
            'id': video_id,
            'title': title,
            'url': href,
            'thumbnail': f'https://i.ytimg.com/vi/{video_id}/hqdefault.jpg',
            'publishedAt': published.astimezone(dt.timezone.utc).isoformat().replace('+00:00', 'Z'),
            'membersOnly': playlist == MEMBERS,
        }


def latest(now):
    videos = {}
    for playlist in (PUBLIC, MEMBERS):
        for item in entries(read_feed(playlist), playlist, now):
            # A former members-only release may already be on the public playlist.
            videos.setdefault(item['id'], item)
    items = sorted(videos.values(), key=lambda v: dt.datetime.fromisoformat(v['publishedAt']), reverse=True)[:LIMIT]
    if len(items) != LIMIT:
        raise UpdateError('Fewer than six distinct published videos.')
    return {'schemaVersion': 1, 'source': 'youtube_playlists', 'channelId': CHANNEL,
            'channelUrl': 'https://www.youtube.com/@xen_csj', 'items': items}


def refresh(path=OUTPUT):
    data = latest(dt.datetime.now(dt.timezone.utc))
    if path.exists() and json.loads(path.read_text(encoding='utf-8')) == data:
        return False
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    temp.replace(path)
    return True


if __name__ == '__main__':
    try:
        print('Updated six videos.' if refresh() else 'Latest six videos unchanged.')
    except (UpdateError, ValueError, OSError) as exc:
        sys.exit(f'YouTube refresh failed. Previous list retained. {exc}')
