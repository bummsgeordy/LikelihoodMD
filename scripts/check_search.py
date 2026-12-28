"""Prüft die tatsächlich gebauten Dokumente vor der Veröffentlichung, ohne Netzzugriff."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urldefrag
from xml.etree import ElementTree as XML
import re
import sys


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.canonicals, self.anchors, self.redirects, self.robots, self.titles = [], [], [], [], []
        self.description = ""
        self.in_title = self.in_head = False
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, name, attrs):
        a = dict(attrs)
        if name == "a" and a.get("href"):
            self.anchors.append(a["href"])
        if name == "head":
            self.in_head = True
        if self.in_head and name == "title":
            self.in_title = True
            self.titles.append("")
        if name == "link" and "canonical" in a.get("rel", "").lower().split():
            self.canonicals.append(a.get("href"))
        if name == "meta":
            key = a.get("name", "").lower()
            content = a.get("content", "")
            if key in ("robots", "googlebot"):
                self.robots.extend(re.split(r"[\s,]+", content.lower()))
            if key == "description":
                self.description = content.strip()
            if a.get("http-equiv", "").lower() == "refresh":
                self.redirects.append(content)

    def handle_endtag(self, name):
        if name == "head":
            self.in_head = False
        if name == "title":
            self.in_title = False

    def handle_data(self, text):
        if self.in_title:
            self.titles[-1] += text


def require(condition, message):
    if not condition:
        sys.exit("Suchprüfung fehlgeschlagen · " + message)


def check(root, site, documents):
    robots = (root / "robots.txt").read_text(encoding="utf-8").splitlines()
    require([line.strip() for line in robots if line.strip()] ==
            ["User-agent: *", "Allow: /", "Sitemap: " + site + "sitemap.xml"], "robots.txt")
    xml = XML.parse(root / "sitemap.xml").getroot()
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    require(xml.tag == ns + "urlset", "XML-Namensraum")
    locs = [x.findtext(ns+"loc") for x in xml.findall(ns+"url")]
    urls = set(locs)
    require(site in urls and len(urls) == len(locs) == len(xml), "Sitemap leer, unvollständig oder doppelt")
    links, titles = {}, set()
    for path in documents:
        rel = path.relative_to(root).as_posix()
        if re.fullmatch(r"google[0-9a-f]+\.html", rel):
            require(path.read_text().strip() == "google-site-verification: " + rel, "Google-Prüfdatei")
            continue
        url = site + (rel[:-10] if rel.endswith("/index.html") or rel == "index.html" else rel)
        page = Page(path)
        if page.redirects:
            dest = page.redirects[0].removeprefix("0;url=")
            target = urldefrag(urljoin(url, dest)).url
            require(url not in urls and page.redirects == ["0;url="+dest] and target in urls
                    and page.canonicals == [target] and dest in page.anchors, "Weiterleitung " + url)
            continue
        require(url in urls and page.canonicals == [url], "Sitemap oder Canonical für " + url)
        require(not {"noindex", "none", "nofollow"}.intersection(page.robots), "Robots-Regel " + url)
        require(len(page.titles) == 1 and page.titles[0].strip() and page.description, "Metadaten " + url)
        require(page.titles[0] not in titles, "Doppelter Titel " + page.titles[0])
        titles.add(page.titles[0])
        require(path.stat().st_size < 2000000, "HTML größer als 2 MB · " + url)
        links[url] = set()
        for href in page.anchors:
            target = urldefrag(urljoin(url, href)).url
            if urlsplit(target).hostname != urlsplit(site).hostname:
                continue
            if target not in urls:
                resource = urlsplit(target).path
                if target.startswith(site) and resource.endswith((".pdf", ".csv", ".svg", ".png", ".webp", ".jpg")):
                    require((root / target[len(site):]).is_file(), "Download " + target)
                    continue
                sys.exit("Internes Linkziel fehlt in der Sitemap · " + url + " → " + href)
            links[url].add(target)
    require(urls == set(links), "Sitemap ohne eigene Seite · " + str(urls.difference(links)))
    seen, pending = set(), {site}
    while pending:
        url = pending.pop()
        seen.add(url)
        pending.update(links[url] - seen)
    require(seen == urls, "Ab Startseite nicht verlinkt · " + str(urls - seen))
    print(f"{site} · {len(urls)} eindeutige erreichbare Seiten, interne Links, Canonicals und robots.txt geprüft.")

root = Path(__file__).resolve().parents[1] / "dist"
check(root, "https://likelihood.engert.me/", (path for path in root.rglob("*.html") if path.name != "404.html"))
