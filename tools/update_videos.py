"""유튜브 새 영상을 data/videos.js에 더한다. 키·요금 없음(채널의 공개 RSS).

- 이미 있는 항목은 건드리지 않는다(손으로 고친 제목 유지).
- 받아오기에 실패하면 그 채널은 건너뛰고 기존 목록을 그대로 둔다.
"""
import html
import json
import pathlib
import re
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "videos.js"
CHANNELS = {"church": "UCoEfIL0l7v5Xjamqvac5Xbw", "music": "UCbv9A6Y6Lj2sranIjJTVbHg"}
PREFIX = "window.VIDEOS = "

# "2026. 12. 27. 솔치교회 주일공동예배 [ 제목 ] 요한복음  1:1-14  #솔치교회"
SERVICE = re.compile(r"^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.\s*솔치교회\s+(\S+예배)\s*\[\s*(.*?)\s*\]\s*(.*?)\s*(?:#.*)?$")
# "2026년 12월 27일 / ... 솔치교회 주보를 참조하세요"
BULLETIN = re.compile(r"^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일.*주보")

# 원곡 표시가 있는 제목은 커버곡
COVER = re.compile(r"원곡|커버|cover", re.I)


def day(y, m, d):
    return f"{int(y) % 100:02d}-{int(m):02d}-{int(d):02d}"


def feed(channel_id, tries=4):
    url = "https://www.youtube.com/feeds/videos.xml?channel_id=" + channel_id
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            text = urllib.request.urlopen(req, timeout=30).read().decode("utf-8")
            return [(re.search(r"<yt:videoId>(.*?)<", e).group(1),
                     html.unescape(re.search(r"<title>(.*?)</title>", e, re.S).group(1)).strip())
                    for e in re.findall(r"<entry>(.*?)</entry>", text, re.S)]
        except Exception as ex:  # 유튜브가 가끔 503/404를 돌려준다
            print(f"받기 실패({i + 1}/{tries}) {channel_id}: {ex}")
            time.sleep(5 * (i + 1))
    return None


def is_short(vid):
    """쇼츠 주소는 그대로 열리고, 일반 영상은 watch 주소로 넘어간다. 확인 못 하면 None."""
    try:
        req = urllib.request.Request("https://www.youtube.com/shorts/" + vid, headers={"User-Agent": "Mozilla/5.0"})
        return "/shorts/" in urllib.request.urlopen(req, timeout=30).geturl()
    except Exception as ex:
        print("쇼츠 확인 실패:", vid, ex)
        return None


def merge(data, church, music):
    added = []
    have = {s["id"] for s in data["services"]}
    bulletins = {}
    for vid, title in church or []:
        b = BULLETIN.match(title)
        if b:
            bulletins[day(*b.groups())] = vid
            continue
        m = SERVICE.match(title)
        if m and vid not in have:
            y, mo, d, kind, name, verse = m.groups()
            data["services"].append({"id": vid, "date": day(y, mo, d), "kind": kind, "title": name,
                                     "sub": " ".join(verse.split()), "bul": ""})
            added.append(title)
        elif not m:
            print("형식이 달라 건너뜀:", title)
    for s in data["services"]:
        # 주보는 주일 예배에만 붙는다
        if not s["bul"] and s["kind"] == "주일공동예배" and s["date"] in bulletins:
            s["bul"] = bulletins[s["date"]]
            added.append("주보 " + s["date"])
    data["services"].sort(key=lambda s: s["date"], reverse=True)

    have = {s["id"] for s in data["songs"]}
    new = []
    for vid, title in music or []:
        # 쇼츠는 목록에 넣지 않는다. 확인하지 못한 것은 다음 실행 때 다시 본다.
        if vid not in have and is_short(vid) is False:
            new.append({"id": vid, "title": re.sub(r"\s*#\S+", "", title).strip() or title})
            if COVER.search(title):  # 커버곡만 '오늘의 음악'에 나온다
                new[-1]["cover"] = True
            added.append(title)
    data["songs"] = new + data["songs"]
    return added


def load():
    text = DATA.read_text(encoding="utf-8")
    return json.loads(text[text.index(PREFIX) + len(PREFIX):].rstrip().rstrip(";"))


def save(data):
    DATA.parent.mkdir(exist_ok=True)
    DATA.write_text("// tools/update_videos.py 가 관리한다. 제목은 손으로 고쳐도 유지된다.\n"
                    + PREFIX + json.dumps(data, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    data = load()
    church, music = feed(CHANNELS["church"]), feed(CHANNELS["music"])
    added = merge(data, church, music)
    if added:
        save(data)
    print("추가:", len(added))
    for a in added:
        print(" -", a)
    if church is None and music is None:
        sys.exit("두 채널 모두 받지 못했습니다.")


if __name__ == "__main__":
    main()
